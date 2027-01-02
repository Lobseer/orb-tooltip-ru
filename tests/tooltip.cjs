// Run with node -r ts-node/register/transpile-only --test tests/tooltip.cjs
const { test } = require("node:test");
const assert = require("node:assert/strict");
const log = require("electron-log");
log.transports.file.level = false;
log.transports.console.level = false;
const Items = require("../models/Items").default;
const { fleaPrice, fleaQuote, getItemsPricePerSlot } = require("../utils");
const { seasonPrice } = require("../models/seasonPrices");
const { formatNumber, itemShortName, taskName, traderName, translate } = require("../models/i18n");
const { getLanguage } = require("../models/UserConfig");

function catalog() {
  const items = new Items();
  items.items = [
    ["gpu", "Graphics card", "GPU", "Видеокарта", "GPU"],
    ["power", "Power supply unit", "PSU", "Блок питания", "БП"],
    ["rifle", "Colt M4A1 5.56x45 assault rifle", "M4A1", "Штурмовая винтовка Colt M4A1 5.56x45", "M4A1"],
    ["rifle2", "M4A1 default", "M4A1", "Штурмовая винтовка Colt M4A1 5.56x45 По умолчанию", "M4A1"],
    ["pack", "Cartridge pack", "pack", "Пачка патронов", "Пачка"],
    ["other", "Other pack", "pack", "Пачка патронов", "Пачка"],
    ["key", "Backup hideout key", "Hideout", "Ключ от запасного убежища", "Убежище"],
  ].map(([id, name, shortName, ruName, ruShortName]) => ({ id, name, shortName, ruName, ruShortName }));
  items.initializeSearchIndex();
  return items;
}

test("bilingual full names, mixed scripts, OCR repairs and trader price lines", () => {
  const items = catalog();
  for (const text of ["Graphics card", "ВИДЕОКАРТА", "GPU", "Видеокарта ₽12 000", "Видеокарта €305", "Видеoкартa", "Видеокрта"]) {
    assert.equal(items.search(text, 50)?.id, "gpu", text);
  }
  assert.equal(items.search("  Блок   питания  Р250", 50)?.id, "power");
  assert.equal(items.search("Штурмовая винтовка Colt М4А1 5.56х45", 50)?.id, "rifle");
  assert.equal(items.search("Штурмовая винтовка Colt M4A1 5.56x45 По умолчанию", 50)?.id, "rifle2");
});

test("a trader's refusal or a detached price sign after the name is ignored", () => {
  const items = catalog();
  const note = "Торговец не покупает этот предмет";
  assert.equal(items.search(`Видеокарта ${note}`, 50)?.id, "gpu");
  assert.equal(items.search("Штурмовая винтовка Colt M4A1 5.56x45 Торговeц нe пoкупаeт этот предмет", 50)?.id, "rifle");
  assert.equal(items.search("Блок питания Торговец не покупаст этот", 50)?.id, "power");
  assert.equal(items.search("Блок питания Р 55 158", 50)?.id, "power");
  // A leftover fragment is still not enough to guess from
  for (const text of [note, `card) ${note}`, `Graphics ${note}`]) {
    assert.equal(items.search(text, 0), null, text);
  }
});

test("an ammo box shows the round inside it, and identical boxes are not ambiguous", async (t) => {
  const { ammoStatsFor } = require("../models/ammoEffectiveness");
  const original = global.fetch;
  t.after(() => { global.fetch = original; });
  const M855A1 = "54527ac44bdc2d36668b4567", BP = "56dfef82d2720bbd668b4567";
  const box = (id, round) => ({ id, width: 1, height: 1, types: ["ammoBox", "noFlea"], containsItems: [{ item: round, count: 50 }] });
  const names = { round: "5.56x45mm M855A1", a: "5.56x45mm M855A1 ammo pack (50 pcs)", b: "5.45x39mm BP gs ammo pack (120 pcs)", c: "5.45x39mm BP gs ammo pack (120 pcs)", d: "5.8x42mm DBP191 ammo pack (20 pcs)", kit: "Gift case" };
  const responses = {
    items: { items: { [M855A1]: { id: M855A1, width: 1, height: 1, types: ["ammo"], properties: { penetrationPower: 44 } }, a: box("a", M855A1), b: box("b", BP), c: box("c", BP), d: box("d", "no chart"),
      kit: { id: "kit", width: 1, height: 1, types: ["container"], containsItems: [{ item: M855A1 }] } } },
    items_en: Object.fromEntries(Object.entries(names).map(([k, v]) => [`${k === "round" ? M855A1 : k} Name`, v])),
    items_ru: { "a Name": "Пачка патронов 5.56x45мм M855A1 (50 штук)", "b Name": "Пачка патронов 5.45x39мм БП гс (120 штук)", "c Name": "Пачка патронов 5.45x39мм БП гс (120 штук)" },
    traders: {}, traders_en: {}, traders_ru: {},
  };
  global.fetch = async (url) => ({ ok: true, json: async () => ({ data: responses[url.split("/").pop()] ?? {} }) });
  const items = new Items();
  items.getItemTasksMap = async () => null;
  await items.fetchItems();
  const round = ammoStatsFor(items.search(names.round, 50));
  assert.ok(round);
  for (const text of [names.round, names.a]) assert.equal(items.search(text, 50).penetration, 44, text);
  assert.equal(items.search(names.kit, 50).penetration, undefined);
  for (const text of [names.a, "Пачка патронов 5.56x45мм M855A1 (50 штук)"]) assert.equal(ammoStatsFor(items.search(text, 50)), round, text);
  for (const text of [names.b, "Пачка патронов 5.45x39мм БП гс (120 штук)"]) assert.equal(ammoStatsFor(items.search(text, 50)), ammoStatsFor({ id: BP }), text);
  assert.ok(ammoStatsFor({ id: BP }));
  assert.equal(ammoStatsFor(items.search(names.d, 50)), null);
  assert.equal(ammoStatsFor(items.search(names.kit, 50)), null);
});

test("anything that protects carries its armour class, and vests what is left without plates", async (t) => {
  const original = global.fetch;
  t.after(() => { global.fetch = original; });
  const plates = { nameId: "Front_plate", allowedPlates: ["plate"] }, soft = (n) => ({ nameId: "Soft_armor_front", class: n });
  const properties = {
    plate: { class: 6, armorSlots: [] },
    helmet: { class: 4, armorSlots: [soft(4), soft(3)] },
    visor: { class: 3 },
    glasses: { class: 1 }, sunglasses: { class: 0 },
    vest: { class: 6, armorSlots: [plates, soft(3), soft(2)] },
    carrier: { class: 5, armorSlots: [plates] },
    bare: { class: 2, armorSlots: [plates, soft(2)] },
    rig: { capacity: 12 }, gun: undefined,
  };
  const expected = { plate: [6], helmet: [4], visor: [3], glasses: [1], sunglasses: [], vest: [6, 3], carrier: [5, 0], bare: [2], rig: [], gun: [] };
  const items = Object.fromEntries(Object.entries(properties).map(([id, p]) => [id, { id, width: 1, height: 1, types: [], properties: p }]));
  global.fetch = async (url) => ({ ok: true, json: async () => ({ data: url.endsWith("/items") ? { items } : {} }) });
  for (const item of await new Items().getItemsPromise()) {
    assert.deepEqual([item.armorClass, item.armorClassNoPlates], [expected[item.id][0], expected[item.id][1]], item.id);
  }
});

test("names read with several wrong digits, or with the stash hint after them, still match", () => {
  const items = new Items();
  items.items = [
    ["ap", ".300 Blackout AP ammo pack (50 pcs)", "Пачка патронов .300 Blackout AP (50 штук)"],
    ["m62", ".300 Blackout M62 Tracer ammo pack (50 pcs)", "Пачка патронов .300 Blackout M62 Tracer (50 штук)"],
    ["acp", ".45 ACP AP ammo pack (50 pcs)", "Пачка патронов .45 ACP AP (50 штук)"],
    ["pp", "7.62x39mm PP gzh", "7.62x39мм ПП гж"],
    ...["БС", "БТ", "ПП", "ПС", "Т"].map((name) => [name, `5.45x39mm ${name} gs`, `5.45x39мм ${name} гс`]),
    ["sugar", "Pack of sugar", "Пачка сахара"],
    ["bp30", "BP pack (30 pcs)", "Пачка патронов БП (30 штук)"],
    ["bp50", "BP pack (50 pcs)", "Пачка патронов БП (50 штук)"],
  ].map(([id, name, ruName]) => ({ id, name, shortName: id, ruName, ruShortName: id }));
  items.initializeSearchIndex();
  // All but the last two are real reads from the app's log
  for (const [text, id] of [
    ["Пачка патронов .380 Blackout AP (58 штук)", "ap"],
    ["Пачка патронов .380 Blackout АР (58 штук)", "ap"],
    ["Пачка патронов .508 Blackout M62 Tracer (58 штук)", "m62"],
    ["Пачка патронов 3828 Blackout M62 Tracer (50 штук)", "m62"],
    ["Пачка патронов .45 ACP АР (58 штую", "acp"],
    ["762х59мм ПП mk", "pp"],
    ["5.45х59мм BC re", "БС"],
    ["5.45х59мм БТ re", "БТ"],
    ["5.45х59мм ПП re", "ПП"],
    ["5.45х59мм ПС re", "ПС"],
    ["Пачка сахара Переместить в СХРОН", "sugar"],
    ["Пачка сахара Надеть в Уши", "sugar"],
    ["Пачка патронов БП (30 штук)", "bp30"],
  ]) assert.equal(items.search(text, 50)?.id, id, text);
  // 30 or 50: the read does not say which
  for (const text of ["Пачка патронов БП (88 штую", "Переместить в СХРОН"]) assert.equal(items.search(text, 50), null, text);
});

test("a trader price whose rouble sign reads as a 2 is ignored", () => {
  const items = new Items();
  items.items = [
    ["tags", "Dogtag case", "Кейс для жетонов"],
    ["keys", "Key tool", "Ключница"],
    ["rfb", "Kel-Tec RFB 7.62x51 rifle", "Винтовка Kel-Tec RFB 7.62x51"],
    ["k114", "Dorm room 114 key", "Ключ от комнаты 114 общежития"],
    ["grip", "Type 20 pistol grip", "Пистолетная рукоятка для Type 20"],
    ["gpu", "Graphics card", "Видеокарта"],
  ].map(([id, name, ruName]) => ({ id, name, shortName: id, ruName, ruShortName: id }));
  items.initializeSearchIndex();
  for (const [text, id] of [
    ["Кейс для жетонов 28", "tags"],
    ["Кейс для жетонов 2 409 355", "tags"],
    ["Кейс для жетонов =50", "tags"],
    ["Ключница 230", "keys"],
    ["Винтовка Kel-Tec RFB 7.62x51 24", "rfb"],
    ["Ключ от комнаты 114 общежития 23", "k114"],
    ["Пистолетная рукоятка для Type 20", "grip"],
    ["Пистолетная рукоятка для Type 20 2345", "grip"],
    ["Graphics card 289 794", "gpu"],
  ]) assert.equal(items.search(text, 50)?.id, id, text);
  for (const text of ["Неизвестный предмет 23", "gpu 24", "2 409 355"]) assert.equal(items.search(text, 50), null, text);
});

test("a same-named entry without any price does not hide the priced item", () => {
  const build = (order) => {
    const items = new Items();
    items.items = order.map(([id, name, ruName, trader, avgDay = 0]) => ({ id, name, shortName: id, ruName, ruShortName: id,
      prices: { latest: 0, avgDay, trader: { name: "N/A", price: trader } } }));
    items.initializeSearchIndex();
    return items;
  };
  const list = [
    ["docs", "Document case", "Планшет для документов", 73686],
    ["docs2", "Documents case", "Планшет для документов", 0],
    ["flea", "Poster", "Плакат", 0, 500],
    ["flea2", "Poster", "Плакат", 0],
    ["a", "Girl poster", "Плакат с девушкой", 22000],
    ["b", "Girl poster", "Плакат с девушкой", 5280],
    ["c", "Armored case", "Бронированный кейс", 0],
    ["d", "Armored case", "Бронированный кейс", 0],
  ];
  for (const items of [build(list), build([...list].reverse())]) {
    for (const [text, id] of [["Планшет для документов", "docs"], ["Планшет для документов 23", "docs"], ["Documents case", "docs2"], ["Плакат", "flea"]]) {
      assert.equal(items.search(text, 50)?.id, id, text);
    }
    for (const text of ["Плакат с девушкой", "Бронированный кейс"]) assert.equal(items.search(text, 50), null, text);
  }
});

test("unidentified menu text and duplicate IDs do not choose a variant", () => {
  const items = catalog();
  for (const text of ["HIDEOUT", "Убежище", "stash", "Схрон", "Пачка патронов", "M4A1", "Пачка", "pack", "БП", "12345", "Неверная вещь GPU"]) {
    assert.equal(items.search(text, 50), null, text);
  }
});

test("native seasonal quotes, stale data and RUB comparisons", () => {
  const data = {
    items: { eur: { buyFromTrader: [{ currency: "RUB", price: 184 }] },
      gpu: { avg24hPrice: 99999, lastLowPrice: 1 } },
    fleaMarket: { allowedCurrencies: ["EUR"] },
  };
  const feed = { data: { currencies: { EUR: "eur" }, prices: {
    gpu: { EUR: { avg24hPrice: 205, lastLowPrice: 210, lastScan: "2020-01-01" } },
  } } };
  const quote = seasonPrice("gpu", data, feed);
  assert.equal(quote.symbol, "€");
  assert.equal(quote.stale, true);
  const item = { prices: { ...quote, trader: { price: 8420 } }, availableOnFleaMarket: true, slots: 2 };
  assert.equal(fleaQuote(item), 205);
  assert.equal(fleaPrice(item), 37720);
  assert.equal(getItemsPricePerSlot(item), 18860);
  delete feed.data.prices.gpu;
  assert.equal(seasonPrice("gpu", data, feed), null);
  data.fleaMarket.allowedCurrencies = ["USD", "RUB"];
  assert.equal(seasonPrice("gpu", data), null);
});

test("refresh replaces prices and names, failed translation preserves cached names", async (t) => {
  const items = new Items();
  items.getItemTasksMap = async () => null;
  const original = global.fetch;
  t.after(() => { global.fetch = original; });
  let price = 420;
  let alias = "Видеокарта";
  global.fetch = async (url) => {
    assert.ok(url.startsWith("https://json.tarkov.dev/pvp-season/"));
    const name = url.split("/").pop();
    if (!alias && name === "items_ru") throw Error("offline");
    const responses = {
      items: { items: { a: { id: "a", width: 1, height: 1, types: [] } }, fleaMarket: { allowedCurrencies: ["RUB"] } },
      items_en: { "a Name": "Graphics card", "a ShortName": "GPU" },
      items_ru: { "a Name": alias },
      traders: {}, traders_en: {},
      prices: { prices: { a: { RUB: { avg24hPrice: price, lastScan: new Date().toISOString() } } } },
    };
    return { ok: true, json: async () => ({ data: responses[name] }) };
  };
  await items.fetchItems("pvp-season");
  assert.equal(items.search(alias).prices.avgDay, 420);
  price = 456;
  alias = null;
  await items.fetchItems("pvp-season");
  assert.equal(items.search("Видеокарта").prices.avgDay, 456);
  alias = "Проверка обновления";
  await items.fetchItems("pvp-season");
  assert.equal(items.search(alias).id, "a");
  assert.equal(items.search("Видеокарта"), null);
  assert.equal(items.search("Graphics card").id, "a");
});

test("trader, quest and hideout names load in both languages and fall back to English", async (t) => {
  const original = global.fetch;
  t.after(() => { global.fetch = original; });
  let offline = false;
  const responses = {
    items: { items: { a: { id: "a", width: 1, height: 1, types: [], sellToTrader: [{ trader: "m", priceRUB: 11519 }] } } },
    items_en: { "a Name": "AK-74M rifle", "a ShortName": "AK-74M" },
    items_ru: { "a Name": "Автомат АК-74М", "a ShortName": "АК-74М" },
    traders: { m: { id: "m", name: "m Nickname" } },
    traders_en: { "m Nickname": "Mechanic" }, traders_ru: { "m Nickname": "Механик" },
    tasks: { tasks: { q: { id: "q", name: "q name", objectives: [{ type: "giveItem", items: ["a", "b"], count: 1 }] } } },
    tasks_en: { "q name": "The Punisher - Part 5" }, tasks_ru: { "q name": "Каратель. Часть 5" },
    hideout: { h: { id: "h", name: "area", levels: [{ id: "h1", level: 2, itemRequirements: [{ item: "a", count: 3 }] }] } },
    hideout_en: { area: "Workbench" }, hideout_ru: { area: "Верстак" },
  };
  global.fetch = async (url) => {
    const name = url.split("/").pop();
    if (offline && name.endsWith("_ru")) throw Error("offline");
    return { ok: true, json: async () => ({ data: responses[name] }) };
  };
  const load = async () => {
    const items = new Items();
    await items.fetchItems();
    await items.attachItemTasks(items.getItemTasksMap("regular"), items.fetchGeneration);
    return items;
  };
  const names = (item, lang) => [itemShortName(lang, item), traderName(lang, item.prices.trader), ...item.tasks.map(task => taskName(lang, task))];
  const english = ["AK-74M", "Mechanic", "The Punisher - Part 5 (any of 2)", "Workbench 2"];
  const item = (await load()).getItemById("a");
  assert.deepEqual(names(item, "ru"), ["АК-74М", "Механик", "Каратель. Часть 5 (любой из 2)", "Верстак 2"]);
  assert.deepEqual(names(item, "en"), english);
  offline = true;
  const items = await load();
  assert.deepEqual(names(items.getItemById("a"), "ru"), english);
  // The failed download is retried rather than cached for the session
  offline = false;
  await items.fetchItems();
  await items.attachItemTasks(items.getItemTasksMap("regular"), items.fetchGeneration);
  assert.equal(taskName("ru", items.getItemById("a").tasks[1]), "Верстак 2");
});

test("closing or minimizing hides to the tray, Exit quits, and without a tray closing quits", (t) => {
  const { EventEmitter } = require("node:events");
  const key = require.resolve("electron");
  const old = require.cache[key];
  t.after(() => { if (old) require.cache[key] = old; else delete require.cache[key]; });
  let menu, trayFails = false, quits = 0;
  const app = Object.assign(new EventEmitter(), { quit: () => { quits++; app.emit("before-quit"); } });
  class Tray extends EventEmitter {
    constructor() { super(); if (trayFails) throw Error("no tray"); }
    setToolTip() {}
    setContextMenu(value) { menu = value; }
  }
  require.cache[key] = { exports: { app, Tray, Menu: { buildFromTemplate: (template) => template } } };
  const AppTray = require("../main/services/tray").default;
  const start = () => {
    const calls = [];
    const win = Object.assign(new EventEmitter(), { minimized: false, isDestroyed: () => false,
      isMinimized: () => win.minimized, webContents: { send: (channel) => calls.push(channel) } });
    for (const name of ["hide", "show", "focus", "restore"]) win[name] = () => calls.push(name);
    const tray = new AppTray(() => win, "icon.ico", "ru");
    tray.attach(win);
    const close = () => { let prevented = false; win.emit("close", { preventDefault: () => { prevented = true; } }); return prevented; };
    return { calls, win, tray, close };
  };
  const { calls, win, tray, close } = start();
  assert.equal(close(), true);
  win.emit("minimize");
  assert.deepEqual(calls.splice(0), ["hide", "hide"]);
  win.minimized = true;
  menu.find(item => item.label === "Настройки").click();
  assert.deepEqual(calls.splice(0), ["restore", "show", "focus", "open-settings"]);
  tray.setLanguage("en");
  assert.deepEqual(menu.map(item => item.label), ["Open Tarkov Price Checker", "Settings", undefined, "Exit"]);
  assert.equal(quits, 0);
  menu.find(item => item.label === "Exit").click();
  assert.equal(quits, 1);
  assert.equal(close(), false);
  trayFails = true;
  assert.equal(start().close(), false);
  assert.equal(quits, 2);
});

test("an item is logged once per hover, not each time the mouse stops on it", () => {
  const HoverCounter = require("../models/HoverCounter").default;
  const counter = new HoverCounter(), gpu = { id: "gpu", shortSide: 1 }, rifle = { id: "rifle", shortSide: 2 };
  // On a 1080-pixel screen, where a slot is 63 pixels
  const read = (item, x) => counter.read(item, { x, y: 500 }, 1080);
  assert.equal(read(gpu, 500), true);
  assert.equal(read(gpu, 520), false);
  assert.equal(read(gpu, 535), false);
  assert.equal(read(gpu, 563), true, "the same item in the next slot");
  counter.move({ x: 700, y: 500 });
  assert.equal(counter.watching, false);
  assert.equal(read(gpu, 563), true, "off the item and back");
  assert.equal(read(rifle, 570), true);
  assert.equal(read(rifle, 640), false, "a bigger item takes longer to leave");
  assert.equal(read(gpu, 641), true);
  // Everything is twice as far apart in 4K
  assert.equal(counter.read(rifle, { x: 0, y: 0 }, 2160), true);
  assert.equal(counter.read(rifle, { x: 150, y: 0 }, 2160), false);
});

test("the search log counts hovers, removes one at a time and only sounds for new items", (t) => {
  const listeners = {};
  global.window = { electron: { receive: (channel, run) => { listeners[channel] = run; } } };
  t.after(() => { delete global.window; });
  const state = require("../renderer/state/priceList");
  const rows = () => state.PRICE_LIST.get({ noproxy: true }).map(({ id, count, mostRecentlyAddedItem }) => [id, count, mostRecentlyAddedItem]);
  const hover = (id) => listeners["new-tooltip-item"](null, { id, name: id, prices: {}, slots: 1, tasks: [] });
  const sound = () => state.TRIGGER_SOUND_ON_SCAN_BIT.get();
  hover("a");
  hover("b");
  const before = sound();
  hover("a");
  assert.equal(sound(), before);
  assert.deepEqual(rows(), [["b", 1, false], ["a", 2, true]]);
  state.addToItemCount("b");
  state.removeOneFromPriceList("a");
  assert.deepEqual(rows(), [["b", 2, false], ["a", 1, true]]);
  state.removeOneFromPriceList("a");
  assert.deepEqual(rows(), [["b", 2, false]]);
  listeners["clear-log"]();
  assert.deepEqual(rows(), []);
});

test("hotkeys are read from key presses and work whatever the keyboard language", () => {
  const { getHotkeys, hotkeyLabel, readHotkey, virtualKey } = require("../models/hotkeys");
  const press = (code, ...held) => { const read = readHotkey({ code, ...Object.fromEntries(held.map((name) => [name + "Key", true])) }); return read && (read.key ?? read.problem); };
  const cases = [
    ["F9"], ["Numpad5"], ["NumpadAdd", "shift"], ["KeyK", "ctrl"], ["Digit1", "ctrl", "alt"], ["BracketLeft", "alt"], ["F4", "ctrl"],
    ["KeyK"], ["KeyK", "shift"], ["Space"], ["F6"], ["F4", "alt"], ["KeyD", "meta"], ["CapsLock"], ["ControlLeft", "ctrl"],
  ];
  assert.deepEqual(cases.map((given) => press(...given)), [
    "F9", "num5", "Shift+numadd", "Ctrl+K", "Ctrl+Alt+1", "Alt+[", "Ctrl+F4",
    "modifier", "modifier", "modifier", "calibration", "unsupported", "unsupported", "unsupported", null,
  ]);
  assert.deepEqual(["Ctrl+num5", "numadd", "Ctrl+K", "F4"].map(hotkeyLabel), ["Ctrl+Num 5", "Num +", "Ctrl+K", "F4"]);
  assert.deepEqual(["F1", "Ctrl+F12", "num5", "Ctrl+K", "Alt+[", "Shift+PageUp"].map(virtualKey), [0x70, 0x7b, 0x65, 0x4b, 0xdb, 0x21]);
  assert.deepEqual(getHotkeys({ hotkeys: { clearLog: "" } }), { toggleWindow: "F1", clearLog: "" });
});

test("changing a hotkey saves it only if it is free, and a hidden window gives up the log key", async (t) => {
  const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const { EventEmitter } = require("node:events"), fs = require("node:fs"), os = require("node:os"), path = require("node:path");
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "tpc-")), file = path.join(root, "user-config.json");
  const key = require.resolve("electron"), modules = ["config", "hotkeys"].map((name) => require.resolve(`../main/services/${name}`));
  const old = require.cache[key], held = {};
  // Electron reports a key again if it is registered while being reported
  let reporting = false, down = true;
  const press = (name) => { reporting = true; held[name](); reporting = false; };
  require.cache[key] = { exports: {
    app: { getPath: () => root, getPreferredSystemLanguages: () => ["en"] },
    globalShortcut: {
      register: (name, run) => { assert.equal(reporting, false); if (name === "bad") throw Error("conversion"); if (name === "F8" || held[name]) return false; held[name] = run; return true; },
      unregister: (name) => { assert.equal(reporting, false); changes++; delete held[name]; },
    },
  } };
  for (const name of modules) delete require.cache[name];
  t.after(() => {
    if (old) require.cache[key] = old; else delete require.cache[key];
    for (const name of modules) delete require.cache[name];
    fs.rmSync(root, { recursive: true });
  });
  // The switch this replaced was off
  fs.writeFileSync(file, '{"enableMainWindowToggle":false}');
  const Hotkeys = require("../main/services/hotkeys").default;
  let visible = true, changes = 0;
  const win = Object.assign(new EventEmitter(), { isVisible: () => visible }), ran = [];
  const toggle = () => { ran.push("window"); visible = !visible; win.emit(visible ? "show" : "hide"); };
  const hotkeys = new Hotkeys(() => win, { toggleWindow: toggle, clearLog: () => ran.push("clear") }, () => down);
  const keys = () => Object.keys(held).sort();
  hotkeys.watch(win);
  assert.deepEqual(keys(), ["F4"]);
  assert.equal(hotkeys.set("toggleWindow", "F2"), true);
  assert.equal(hotkeys.set("clearLog", "F8"), false);
  assert.deepEqual(keys(), ["F2", "F4"]);
  assert.deepEqual(JSON.parse(fs.readFileSync(file, "utf8")).hotkeys, { toggleWindow: "F2" });
  press("F4");
  changes = 0;
  press("F2");
  await pause(60);
  // Held down, so still the same press
  press("F2");
  await pause(60);
  assert.deepEqual(ran, ["clear", "window"]);
  assert.deepEqual([keys(), changes], [["F2"], 1], "only the log key changes with the window");
  down = false;
  await pause(60);
  press("F2");
  await pause(60);
  assert.deepEqual([ran.length, keys()], [3, ["F2", "F4"]]);
  hotkeys.pause(true);
  assert.deepEqual(keys(), []);
  win.emit("blur");
  assert.deepEqual(keys(), ["F2", "F4"]);
  visible = false;
  win.emit("hide");
  assert.deepEqual(keys(), ["F2"]);
  visible = true;
  win.emit("show");
  assert.equal(hotkeys.set("clearLog", ""), true);
  assert.equal(hotkeys.set("toggleWindow", "bad"), false);
  assert.deepEqual(keys(), ["F2"]);
});

test("calibration takes F6 only while it waits, and saves nothing unless it finds a tooltip", (t) => {
  const { EventEmitter } = require("node:events"), fs = require("node:fs"), os = require("node:os"), path = require("node:path");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tpc-")), file = path.join(dir, "scanningConfig.json");
  const key = require.resolve("electron"), service = require.resolve("../main/services/calibration");
  const old = require.cache[key], childProcess = require("node:child_process"), { spawn } = childProcess;
  let keys = {}, taken = false, helper, sent = [];
  require.cache[key] = { exports: { globalShortcut: {
    register: (name, run) => { if (!taken) keys[name] = run; return !taken; }, unregister: (name) => { delete keys[name]; } } } };
  childProcess.spawn = () => {
    const stream = () => Object.assign(new EventEmitter(), { setEncoding() {} });
    helper = Object.assign(new EventEmitter(), { stdout: stream(), stderr: stream(), written: [], killed: 0, kill() { this.killed++; } });
    helper.stdin = { write: (text) => helper.written.push(text) };
    return helper;
  };
  t.after(() => {
    childProcess.spawn = spawn;
    if (old) require.cache[key] = old; else delete require.cache[key];
    delete require.cache[service];
    fs.rmSync(dir, { recursive: true });
  });
  const Calibration = require(service).default;
  const calibration = new Calibration(dir, (channel, noTooltip) => sent.push(noTooltip ? `${channel}: no tooltip` : channel));
  const begin = () => { sent = []; calibration.start(); helper.stdout.emit("data", "HOVER OVER ITEM WITH ONE ROW\r\n"); };
  const last = () => sent[sent.length - 1];

  calibration.start();
  assert.deepEqual(keys, {});
  calibration.cancel();
  begin();
  assert.equal(last(), "screen-configure-started");
  keys.F6();
  assert.deepEqual([keys, helper.written], [{}, ["NEXT\n"]]);
  // The result can arrive in pieces
  helper.stdout.emit("data", "Searching\r\nRESULT||1");
  helper.stdout.emit("data", "4||-12\r\n");
  helper.emit("close", 0);
  assert.equal(last(), "screen-configure-scan-complete");
  assert.equal(fs.readFileSync(file, "utf8"), '{"offsetX":14,"offsetY":-12}');

  begin();
  keys.F6();
  helper.stdout.emit("data", "RESULT||0||0\r\n");
  assert.equal(last(), "screen-configure-failed: no tooltip");
  assert.equal(fs.readFileSync(file, "utf8"), '{"offsetX":14,"offsetY":-12}');

  begin();
  calibration.cancel();
  helper.emit("close", null);
  assert.deepEqual([last(), keys, helper.killed], ["end-screen-configure", {}, 1]);

  calibration.start();
  helper.emit("error", Error("missing"));
  assert.equal(last(), "screen-configure-failed");
  taken = true;
  begin();
  assert.equal(last(), "screen-configure-failed");
});

test("settings from ORBB ToolTip carry over once and new users get defaults", (t) => {
  const fs = require("node:fs"), os = require("node:os"), path = require("node:path");
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "tpc-"));
  const key = require.resolve("electron"), service = require.resolve("../main/services/config");
  const old = require.cache[key];
  let userData, windows = ["ru-RU"];
  require.cache[key] = { exports: { app: { getPath: (name) => name === "appData" ? root : userData, getPreferredSystemLanguages: () => windows } } };
  delete require.cache[service];
  t.after(() => {
    if (old) require.cache[key] = old; else delete require.cache[key];
    delete require.cache[service];
    fs.rmSync(root, { recursive: true });
  });
  const { getUserConfigData, setUserConfigData } = require(service);
  const start = (name) => { userData = path.join(root, name); fs.mkdirSync(userData, { recursive: true }); return getUserConfigData(); };
  assert.equal(start("first use").enableTooltips, false);
  for (const [list, expected] of [[["ru-RU", "en-US"], "ru"], [["en-GB", "ru"], "en"], [["uk-UA", "ru-RU"], "ru"], [["de-DE"], "en"], [[], "en"]]) {
    windows = list;
    assert.equal(start(`new user ${list}`).language, expected);
  }
  assert.equal(start("first use").language, "ru", "a saved language stays when Windows changes");
  const previous = path.join(root, "tarkov-price-tooltip");
  fs.mkdirSync(previous);
  const kept = { gameMode: "pvp-season", enableTooltips: true, language: "en" };
  // The last two are settings that no longer exist
  const saved = JSON.stringify({ ...kept, tarkovMarketApiKey: "secret", lowestAcceptableScore: 5 });
  fs.writeFileSync(path.join(previous, "user-config.json"), saved);
  const config = start("Tarkov Price Checker");
  assert.deepEqual(config, kept);
  setUserConfigData({ ...config, gameMode: "pve" });
  assert.equal(start("Tarkov Price Checker").gameMode, "pve");
  assert.doesNotMatch(fs.readFileSync(path.join(userData, "user-config.json"), "utf8"), /secret/);
  assert.equal(fs.readFileSync(path.join(previous, "user-config.json"), "utf8"), saved);
  const unset = path.join(root, "no language");
  fs.mkdirSync(unset);
  fs.writeFileSync(path.join(unset, "user-config.json"), "{}");
  windows = ["ru-RU"];
  assert.equal(start("no language").language, "ru");
});

test("language setting, placeholders and number grouping", () => {
  assert.equal(getLanguage({}), "ru");
  assert.equal(getLanguage({ language: "en" }), "en");
  assert.equal(translate("ru", "lvl {n}", 25), "ур. 25");
  assert.equal(translate("en", "+{n} more", 3), "+3 more");
  assert.equal(formatNumber("ru", 1234567), "1\u00a0234\u00a0567");
  assert.equal(formatNumber("en", 11519), "11,519");
});

test("UTF-8 lines survive chunking, stale cursor reads are ignored and movement clears the overlay", async (t) => {
  const key = require.resolve("electron");
  const old = require.cache[key];
  let cursor = { x: 42, y: 55 };
  const screen = {
    getCursorScreenPoint: () => cursor,
    getDisplayNearestPoint: () => ({ scaleFactor: 1, bounds: { x: 0, y: 0, width: 1920, height: 1080 } }),
  };
  require.cache[key] = { exports: { screen, BrowserWindow: class {} } };
  t.after(() => { if (old) require.cache[key] = old; else delete require.cache[key]; });
  const OCR = require("../models/OCRProcess").default;
  const reader = new OCR(catalog(), { isVisible: () => false });
  const sent = [];
  let bounds;
  reader.getMousePos = screen.getCursorScreenPoint;
  reader.tooltipWindow = {
    isDestroyed: () => false, webContents: { send: (_, item) => sent.push(item) },
    setPosition: () => {}, setBounds: (value) => { bounds = value; },
  };
  reader.onNewData("IGNORE||CONFIG FILE FOUND\nВидеокарта||40,40\nБлок пи");
  assert.equal(sent.length, 0);
  reader.onNewData("тания||42,55\r\n");
  // Both names are sent: the overlay picks one by the language setting
  assert.equal(itemShortName("ru", sent[0]), "БП");
  assert.equal(itemShortName("en", sent[0]), "PSU");
  reader.onNewData("MOUSEMOVE\n");
  assert.equal(sent[1], null);
  await new Promise(resolve => setTimeout(resolve, 45));
  assert.equal(bounds.width, 0);

  // The log gets an item again only after the cursor has been off it
  const logged = [];
  reader.setPriceListWindow({ isVisible: () => true, webContents: { send: (_, item) => logged.push(item.id) } });
  const stop = (x) => { cursor = { x, y: 55 }; reader.onNewData(`Видеокарта||${x},55\n`); };
  stop(42);
  reader.onNewData("MOUSEMOVE\n");
  stop(50);
  assert.equal(logged.length, 1);
  reader.onNewData("MOUSEMOVE\n");
  cursor = { x: 300, y: 55 };
  await new Promise(resolve => setTimeout(resolve, 120));
  stop(50);
  assert.equal(logged.length, 2);
});
