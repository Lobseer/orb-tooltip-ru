import Item, { ItemTask } from "./Item";
import MiniSearch from "minisearch";
import TaskData, { TrackerProgress, QuestEventMap } from "./TaskData";
import {
  fetchTarkovDevJson,
  TarkovDevTranslationsResponse,
} from "./tarkovDevApi";
import log from "electron-log";
import { seasonPrice, SeasonFeed } from "./seasonPrices";
import { GameMode } from "./UserConfig";

// Item data comes from the flat-file JSON API that powers tarkov.dev
// itself. The old GraphQL API (api.tarkov.dev/graphql) has been
// unavailable since 2026-07; the maintainers point consumers here instead:
// https://github.com/the-hideout/tarkov-api/issues/474

type TarkovDevTraderOffer = {
  trader: string;
  price: number;
  priceRUB: number;
  currency: string;
};

type TarkovDevItem = {
  id: string;
  name: string;
  shortName: string;
  lastScan?: string;
  basePrice?: number;
  buyFromTrader?: { currency: string; price: number }[];
  width: number;
  height: number;
  avg24hPrice: number | null;
  lastLowPrice: number | null;
  iconLink: string;
  types: string[];
  containsItems?: { item: string }[];
  properties?: {
    penetrationPower?: number;
    class?: number;
    // Plate pockets list allowedPlates; built-in soft armour has a class
    armorSlots?: { class?: number; allowedPlates?: string[] }[];
  };
  sellToTrader: TarkovDevTraderOffer[];
  minLevelForFlea: number | null;
};

type TarkovDevItemsResponse = {
  data: {
    items: Record<string, TarkovDevItem>;
    fleaMarket?: { allowedCurrencies?: string[] };
  };
};

type TarkovDevTradersResponse = {
  data: Record<string, { id: string; name: string }>;
};

// Ammo names are the hardest thing on the screen to read: they are dense with
// dots and slashes, which OCR drops outright ("20/70 7.3mm buckshot" comes
// back as "2070 73mm buckshot"), and they end in codes whose letters look
// exactly like digits, so M856A1 reads as MBS6AL. Folding both the catalogue
// and what was read into one alphabet lets the two meet in the middle.
//
// Only use these substitutions after checking unmodified full names.
const OCR_CONFUSABLES: Record<string, string> = {
  o: "0",
  b: "8",
  s: "5",
  i: "1",
  l: "1",
  j: "1",
  z: "2",
};

const LOOKALIKES: Record<string, string> = {
  а: "a", в: "b", е: "e", ё: "e", к: "k", м: "m", н: "h", о: "o",
  р: "p", с: "c", т: "t", у: "y", х: "x", "×": "x",
};

function normalize(text: string): string {
  return text.normalize("NFC").trim().toLowerCase().replace(/\s+/g, " ");
}

function foldForOcr(text: string): string {
  return normalize(text)
    .replace(/[авеёкмнорстух×]/g, (letter) => LOOKALIKES[letter])
    .replace(/[a-z]/g, (letter) => OCR_CONFUSABLES[letter] ?? letter)
    .replace(/[^a-zа-яё0-9]/g, "");
}

function armorClasses({ properties }: TarkovDevItem): Pick<Item, "armorClass" | "armorClassNoPlates"> {
  // Ordinary glasses are listed as class 0
  const armorClass = properties?.class || undefined;
  const slots = properties?.armorSlots ?? [];
  if (!armorClass || !slots.some((slot) => slot.allowedPlates)) return { armorClass };
  const soft = Math.max(0, ...slots.map((slot) => slot.class ?? 0));
  return { armorClass, armorClassNoPlates: soft < armorClass ? soft : undefined };
}

// Keep collisions as explicit misses so a later, weaker match cannot
// silently choose one variant. Multiple aliases of the same ID are fine.
type NameMap = Map<string, string | null>;
const hasPrice = ({ prices }: Item): boolean =>
  !!(prices?.trader?.price || prices?.avgDay || prices?.latest);
function addAlias(index: NameMap, key: string, id: string) {
  if (!key) return;
  if (!index.has(key)) index.set(key, id);
  else if (index.get(key) !== id) index.set(key, null);
}

// The digits 9 and 3 also read for each other ("M993" comes back "M333"),
// but both are real digits, so merging them in the main fold would blur
// genuinely different names - the room 303 and room 309 keys collide. They
// get their own second-chance map instead, where such pairs are dropped as
// ambiguous and everything else resolves exactly.
function foldDigits(text: string): string {
  return foldForOcr(text).replace(/9/g, "3");
}

// The game's zero has a dot inside and reads as 8, a 3 reads as 5, "Б" as "B",
// "гж" as "mk" and "гс" as "re". One name can hold several of these: ".300
// Blackout AP (50 штук)" comes back as ".508 Blackout AP (58 штук)", and
// "5.45x39мм БС гс" as "5.45х59мм BC re". This last-chance fold merges them
// all; names it can no longer tell apart are dropped.
function foldCoarse(text: string): string {
  return foldForOcr(text).replace(/[8б]/g, "0").replace(/[59]/g, "3")
    .replace(/гж/g, "mk").replace(/гc/g, "re");
}

// A trader's tooltip carries the price on a second line, and OCR appends it
// to the name: "9x19mm RIP" reads as "9x19mm RIP P2e88" and misses every
// match. The price renders as a rouble sign plus digits, which OCR turns
// into a token starting with P - strip trailing digit-ish tokens, then one
// such P-token, and what is left is the name.
function stripPriceTail(query: string): string {
  const tokens = query.trim().split(/\s+/);
  let end = tokens.length;
  while (end > 1 && /^[0-9oOeEsSiIl]{1,4}$/.test(tokens[end - 1])) end--;
  // The sign can also be read apart from its digits: "Р 55 158"
  const sign = end < tokens.length ? /^[PР₽€$][0-9a-zA-Zа-яА-Я]{0,6}$/ : /^[PР₽€$][0-9a-zA-Zа-яА-Я]{1,6}$/;
  if (end > 1 && sign.test(tokens[end - 1])) end--;
  else return query;
  return tokens.slice(0, end).join(" ");
}

// The rouble sign often reads as a 2 instead: "Кейс для жетонов 2 409 355",
// "Ключница 230". A few real names end in such a number too ("Type 20"), so
// this is only worth trying once the whole text has matched nothing.
const DIGIT_PRICE_TAIL = /\s+(?:[2=][0-9oOsSiIl!]{1,6}|2(?=\s))(?:\s+[0-9oOsSiIl!]{1,3})*$/;

// Whether two folded names differ by at most one substitution, insertion or
// deletion. Cheap single pass; the strings are already the same alphabet.
function withinOneEdit(a: string, b: string): boolean {
  if (a === b) return true;
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  if (long.length - short.length > 1) return false;

  let i = 0;
  let j = 0;
  let edited = false;
  while (i < short.length && j < long.length) {
    if (short[i] === long[j]) {
      i += 1;
      j += 1;
      continue;
    }
    if (edited) return false;
    edited = true;
    // Same length: a substitution consumes one char of each. Different
    // length: the long side carries the extra char, skip it alone.
    if (short.length === long.length) i += 1;
    j += 1;
  }
  return true;
}

// For an item a trader will not buy, that second line is a sentence instead
// of a price: "Бинт стерильный Торговец не покупает этот предмет". In the
// stash it can be a hint: "Пачка сахара Переместить в СХРОН". Each word may
// carry one misread letter.
const TOOLTIP_NOTES = [["торговец", "не", "покупает"], ["переместить"], ["надеть", "в"]]
  .map((note) => note.map(foldForOcr));
function stripTooltipNote(query: string): string {
  const tokens = query.trim().split(/\s+/);
  const start = tokens.findIndex((_, i) => i > 0 && TOOLTIP_NOTES.some((note) =>
    note.every((word, n) => withinOneEdit(foldForOcr(tokens[i + n] ?? ""), word))));
  return start > 0 ? tokens.slice(0, start).join(" ") : query;
}

export default class Items {
  items: Item[];
  searchIndex: MiniSearch;
  private byId = new Map<string, Item>();
  private fullNames: NameMap = new Map();
  private shortNames: NameMap = new Map();
  private foldedNames: NameMap = new Map();
  private foldedDigits: NameMap = new Map();
  private coarseNames: NameMap = new Map();
  private translations = new Map<GameMode, Record<string, string>>();
  private ruTraders = new Map<GameMode, Record<string, string>>();
  // Repairs already logged, so hovering the same misread does not spam
  private loggedRepairs = new Map<string, number>();
  taskData: TaskData = new TaskData();
  // Accepted / handed-in quests from the game's logs, when available
  private questEvents: QuestEventMap | null = null;
  private lastGameMode: GameMode = "regular";
  // Incremented on every fetch so a slow, older request can never
  // overwrite the results of a newer one (e.g. PvE toggle vs 15-min timer)
  private fetchGeneration = 0;

  constructor() {
    this.items = [];
  }

  async fetchItems(
    gameMode: GameMode = "regular",
    tarkovTrackerApiToken?: string
  ): Promise<void> {
    const generation = ++this.fetchGeneration;
    const russian = fetchTarkovDevJson<TarkovDevTranslationsResponse>(
      `/${gameMode}/items_ru`, 6500
    ).then((response) => response.data).catch((error) => {
      log.warn("Russian names unavailable, using cached aliases if present", error);
      return this.translations.get(gameMode);
    });
    const russianTraders = this.getRussianTraderNames(gameMode);
    const publish = async (catalog: Item[]) => {
      const [ru, ruTraders] = await Promise.all([russian, russianTraders]);
      if (generation !== this.fetchGeneration) return;
      if (!catalog.length) throw new Error("Empty item catalog");
      if (ru) {
        this.translations.set(gameMode, ru);
        for (const item of catalog) {
          const id = item.id;
          item.ruName = ru[`${id} Name`];
          item.ruShortName = ru[`${id} ShortName`];
        }
      }
      for (const { prices: { trader } } of catalog) {
        trader.ruName = ruTraders[(trader.name ?? "").toLowerCase()];
      }
      // A price-only refresh can reuse the search structures. They contain
      // IDs, so replacing the ID lookup still serves the latest prices.
      const sameNames = catalog.length === this.byId.size && catalog.every((item) => {
        const old = this.byId.get(item.id);
        return old && item.name === old.name && item.shortName === old.shortName &&
          item.ruName === old.ruName && item.ruShortName === old.ruShortName;
      });
      this.lastGameMode = gameMode;
      this.items = catalog;
      if (sameNames) this.byId = new Map(catalog.map(item => [item.id, item]));
      else this.initializeSearchIndex();
    };

    // Quest/hideout requirements load in parallel with the items and are
    // attached afterwards; failures there never block price data
    const itemTasksPromise = this.getItemTasksMap(
      gameMode,
      tarkovTrackerApiToken
    );

    try {
      const catalog = await this.getItemsPromise(gameMode);
      if (generation !== this.fetchGeneration) return;
      await publish(catalog);
      // Not awaited: a slow TarkovTracker call must not delay price data
      void this.attachItemTasks(itemTasksPromise, generation);
    } catch (error) {
      console.error("Failed to fetch items:", error);
      throw new Error("Failed to fetch items from API");
    }
  }

  async getItemsPromise(gameMode: GameMode = "regular"): Promise<Item[]> {

    const [itemsResponse, itemTranslations, traderNamesById, prices] =
      await Promise.all([
        fetchTarkovDevJson<TarkovDevItemsResponse>(`/${gameMode}/items`),
        fetchTarkovDevJson<TarkovDevTranslationsResponse>(`/${gameMode}/items_en`),
        this.getTraderNames(gameMode),
        gameMode === "pvp-season"
          ? fetchTarkovDevJson<SeasonFeed>(`/${gameMode}/prices`, 6500).catch((error) => {
              log.warn("Season quotes unavailable, checking item currency", error);
              return undefined;
            })
          : undefined,
      ]);

    if (!itemsResponse?.data?.items) {
      throw new Error(
        "Unexpected response shape from tarkov.dev items endpoint"
      );
    }

    const itemNames = itemTranslations?.data ?? {};

    const formattedData: Item[] = Object.values(itemsResponse.data.items).map(
      (item: TarkovDevItem) => {
        // Highest RUB-equivalent trader sell offer, mirroring the old
        // "best non-flea vendor" logic from the GraphQL API
        const bestTraderOffer = (item.sellToTrader ?? [])
          .map((offer) => ({
            name: traderNamesById[offer.trader],
            price: offer.priceRUB ?? 0,
          }))
          .filter((offer) => offer.name)
          .sort((a, b) => b.price - a.price)[0] ?? {
          name: "N/A",
          price: 0,
        };

        const ammoId = (item.types ?? []).includes("ammoBox")
          ? item.containsItems?.[0]?.item
          : undefined;
        const seasonal = gameMode === "pvp-season";
        const quote = seasonal ? seasonPrice(item.id, itemsResponse.data, prices) : null;
        return {
          id: item.id,
          name: itemNames[`${item.id} Name`] ?? item.name,
          shortName: itemNames[`${item.id} ShortName`] ?? item.shortName,
          availableOnFleaMarket: !(item.types ?? []).includes("noFlea") &&
            (seasonal ? !!quote : item.lastLowPrice != null),
          prices: {
            latest: seasonal ? 0 : item.lastLowPrice ?? item.avg24hPrice ?? 0,
            avgDay: seasonal ? 0 : item.avg24hPrice ?? item.lastLowPrice ?? 0,
            ...quote,
            trader: bestTraderOffer,
          },
          slots: item.width * item.height,
          shortSide: Math.min(item.width, item.height),
          tasks: [] as ItemTask[],
          icon: item.iconLink,
          fleaUnlockLevel:
            typeof item.minLevelForFlea === "number" && item.minLevelForFlea > 0
              ? item.minLevelForFlea
              : undefined,
          ammoId,
          penetration: itemsResponse.data.items[ammoId ?? item.id]?.properties?.penetrationPower,
          ...armorClasses(item),
        };
      }
    );

    console.log(formattedData.length + " items loaded");
    return formattedData;
  }

  // Never rejects - quest/hideout data is an enhancement, not a dependency
  async getItemTasksMap(
    gameMode: string,
    tarkovTrackerApiToken?: string
  ): Promise<Map<string, ItemTask[]> | null> {
    try {
      const token = (tarkovTrackerApiToken ?? "").trim();
      const [sources, progress] = await Promise.all([
        this.taskData.loadSources(gameMode),
        token ? this.taskData.getProgress(token) : Promise.resolve(null),
      ]);
      return this.taskData.buildItemTaskMap(sources, progress, this.questEvents);
    } catch (error) {
      log.warn("Failed to load quest/hideout data:", error);
      return null;
    }
  }

  // Called when the log watcher learns about accepted/finished quests;
  // re-annotates the loaded items without any network traffic
  async setQuestEvents(questEvents: QuestEventMap | null): Promise<void> {
    this.questEvents = questEvents;
    if (this.items.length === 0) return;
    try {
      const sources = await this.taskData.loadSources(this.lastGameMode);
      const taskMap = this.taskData.buildItemTaskMap(
        sources,
        this.taskData.getLastProgress(),
        this.questEvents
      );
      for (const item of this.items) {
        item.tasks = taskMap.get(item.id) ?? [];
      }
    } catch (error) {
      log.warn("Failed to re-annotate items with quest events:", error);
    }
  }

  // Re-pull TarkovTracker progress only (no price refetch) and re-annotate
  // the items; used right after a raid ends
  async refreshTrackerProgress(
    gameMode: GameMode,
    tarkovTrackerApiToken?: string
  ): Promise<TrackerProgress | null> {
    const token = (tarkovTrackerApiToken ?? "").trim();
    if (!token) return null;
    try {
      const [sources, progress] = await Promise.all([
        this.taskData.loadSources(gameMode),
        this.taskData.getProgress(token),
      ]);
      const taskMap = this.taskData.buildItemTaskMap(
        sources,
        progress,
        this.questEvents
      );
      for (const item of this.items) {
        item.tasks = taskMap.get(item.id) ?? [];
      }
      return progress;
    } catch (error) {
      log.warn("Failed to refresh TarkovTracker progress:", error);
      return null;
    }
  }

  async attachItemTasks(
    itemTasksPromise: Promise<Map<string, ItemTask[]> | null>,
    generation: number
  ): Promise<void> {
    const taskMap = await itemTasksPromise;
    if (!taskMap || generation !== this.fetchGeneration) return;

    for (const item of this.items) {
      item.tasks = taskMap.get(item.id) ?? [];
    }
  }

  async getTraderNames(gameMode: string): Promise<Record<string, string>> {
    const traderNamesById: Record<string, string> = {};

    // Trader names are display-only; if this fails, still serve item prices
    // (trader offers fall back to "N/A") rather than failing the whole fetch
    try {
      const [tradersResponse, traderTranslations] = await Promise.all([
        fetchTarkovDevJson<TarkovDevTradersResponse>(`/${gameMode}/traders`),
        fetchTarkovDevJson<TarkovDevTranslationsResponse>(
          `/${gameMode}/traders_en`
        ),
      ]);

      const translated = traderTranslations?.data ?? {};

      for (const trader of Object.values(tradersResponse?.data ?? {})) {
        if (trader?.id) {
          // trader.name holds a translation key like "<id> Nickname"
          traderNamesById[trader.id] = translated[trader.name];
        }
      }
    } catch (error) {
      console.error("Failed to fetch trader names, continuing without:", error);
    }

    return traderNamesById;
  }

  // English trader name (lower case) -> Russian. Never rejects: display only.
  private async getRussianTraderNames(gameMode: GameMode): Promise<Record<string, string>> {
    try {
      const [en, ru] = await Promise.all(["en", "ru"].map((lang) =>
        fetchTarkovDevJson<TarkovDevTranslationsResponse>(`/${gameMode}/traders_${lang}`, 6500)
      ));
      const names: Record<string, string> = {};
      for (const [key, name] of Object.entries(en.data ?? {})) {
        if (key.endsWith(" Nickname") && ru.data?.[key]) names[name.toLowerCase()] = ru.data[key];
      }
      this.ruTraders.set(gameMode, names);
      return names;
    } catch (error) {
      log.warn("Russian trader names unavailable, using cached names if present", error);
      return this.ruTraders.get(gameMode) ?? {};
    }
  }

  initializeSearchIndex(): void {
    if (!this.itemsAreLoaded()) {
      throw new Error(
        "Can't create search index for items, no items have been loaded"
      );
    }

    this.searchIndex = new MiniSearch({
      fields: ["name", "shortName"], // fields to index for full-text search
      searchOptions: {
        fuzzy: 0.2,
        prefix: true,
        boost: {
          shortName: 1.5,
        },
      },
    });

    this.searchIndex.addAll(this.items);

    this.byId.clear();
    this.fullNames.clear();
    this.shortNames.clear();
    this.foldedNames.clear();
    this.foldedDigits.clear();
    this.coarseNames.clear();
    const pricedNames = new Set<string>();
    for (const item of this.items.filter(hasPrice)) {
      for (const name of [item.name, item.ruName]) if (name) pricedNames.add(normalize(name));
    }
    for (const item of this.items) {
      this.byId.set(item.id, item);
      // The game has pairs of identical boxes: same name, round and count. Either
      // will do, where a clash of names would otherwise mean no answer at all
      const twin = this.byId.get(this.fullNames.get(normalize(item.name)) ?? "");
      if (item.ammoId && twin?.ammoId === item.ammoId) continue;
      for (const name of [item.name, item.ruName]) {
        if (!name) continue;
        // Some cases have a second entry with the same name and no price at all.
        // It has nothing to show, so it must not hide the one that does
        if (!hasPrice(item) && pricedNames.has(normalize(name))) continue;
        addAlias(this.fullNames, normalize(name), item.id);
        addAlias(this.foldedNames, foldForOcr(name), item.id);
        addAlias(this.foldedDigits, foldDigits(name), item.id);
        addAlias(this.coarseNames, foldCoarse(name), item.id);
      }
      for (const alias of [item.shortName, item.ruShortName]) {
        if (alias) addAlias(this.shortNames, normalize(alias), item.id);
      }
    }
  }

  search(query: string, lowestAcceptableScore = 0): Item {
    const searchQuery = stripTooltipNote(query);
    const raw = normalize(searchQuery);
    if (!/[a-zа-яё]/.test(raw) || raw.length < 2) return null;
    if (this.fullNames.has(raw)) return this.getItemById(this.fullNames.get(raw));
    const stripped = normalize(stripPriceTail(searchQuery));
    // These menu labels are also real short names for keys in the API.
    if (/^(hideout|stash|убежище|схрон)$/.test(stripped)) return null;
    const queries = raw === stripped ? [raw] : [raw, stripped];
    const unpriced = raw.replace(DIGIT_PRICE_TAIL, "");
    if (unpriced !== raw) queries.push(unpriced);
    if (stripped !== raw && this.fullNames.has(stripped)) {
      return this.getItemById(this.fullNames.get(stripped));
    }
    for (const query of queries) {
      // Traders show full names, so a short one in front of a price is a fragment
      if ((query !== unpriced || unpriced === raw) && this.shortNames.has(query)) {
        return query.length >= 3 ? this.getItemById(this.shortNames.get(query)) : null;
      }
      const key = foldForOcr(query);
      if (key.length < 4) continue;
      let id = this.foldedNames.get(key);
      if (id === undefined) id = this.nearestName(key, this.foldedNames);
      if (id === undefined) id = this.foldedDigits.get(foldDigits(query));
      if (id === undefined) id = this.coarseNames.get(foldCoarse(query));
      if (id === undefined) id = this.nearestName(foldCoarse(query), this.coarseNames);
      if (id === null) return null;
      if (id) {
        const item = this.getItemById(id);
        this.logRepair(searchQuery, item.name);
        return item;
      }
    }
    // A Russian description reduced to its Latin model number can select
    // the wrong colour, calibre or attachment. Keep MiniSearch English-only.
    // The tooltip's second line is Russian too, whatever is left in front of it.
    if (searchQuery !== query || /[а-яё]/.test(stripped) || stripped.length < 4) return null;
    const results = this.searchIndex.search(stripped);
    const top = results[0];
    if (!top || top.score <= lowestAcceptableScore ||
        (results[1] && results[1].score >= top.score * 0.95)) return null;
    // Avoid a fuzzy hit on just one word in a longer item description.
    const item = this.getItemById(top.id);
    if (!stripped.includes(" ") && normalize(item.name).includes(" ") &&
        !withinOneEdit(foldForOcr(stripped), foldForOcr(item.shortName ?? ""))) return null;
    if (this.fullNames.get(normalize(item.name)) === null) return null;
    return item;
  }

  // The same read recurs on every hover of the same item; once per few
  // minutes is enough to see the folding work
  private logRepair(query: string, resolved: string): void {
    if (query.trim().toLowerCase() === resolved.trim().toLowerCase()) return;
    const now = Date.now();
    if (now - (this.loggedRepairs.get(query) ?? 0) < 5 * 60 * 1000) return;
    this.loggedRepairs.set(query, now);
    if (this.loggedRepairs.size > 200) {
      const oldest = this.loggedRepairs.keys().next().value;
      if (oldest !== undefined) this.loggedRepairs.delete(oldest);
    }
    log.info(`OCR read "${query}" as "${resolved}"`);
  }

  // Folding reconciles a letter read for a digit, but not a digit read for
  // a different digit ("5.7x28mm" coming back as "5.2x28mm"). One wrong
  // character against a name this long is still identifying - but only when
  // exactly one item is that close. Two candidates means the read did not
  // say which, and no answer beats a guessed one.
  private nearestName(query: string, names: NameMap): string | null | undefined {
    if (query.length < 8) return undefined;
    let winner: string | undefined;
    for (const [key, id] of names) {
      if (!withinOneEdit(key, query)) continue;
      if (!id || (winner && winner !== id)) return null;
      winner = id;
    }
    return winner;
  }

  getItemById(id: string): Item {
    return this.byId.get(id) ?? null;
  }

  itemsAreLoaded(): boolean {
    if (!this.items || this.items.length === 0) {
      return false;
    }

    return true;
  }
}
