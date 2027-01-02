export default class Item {
  // The smaller of its width and height, in slots
  shortSide?: number;
  id: string;
  name: string;
  shortName: string;
  ruName?: string;
  ruShortName?: string;
  availableOnFleaMarket: boolean;
  prices: ItemPrices;
  slots: number;
  tasks: ItemTask[];
  icon: string;
  // Character level the flea market gates this item behind, when it gates
  // it at all ("Trading items of this type becomes available at level 25")
  fleaUnlockLevel?: number;
  // For an ammo box, the round inside it
  ammoId?: string;
  // Penetration power of a round, or of the round in the box
  penetration?: number;
  // Armour class 1-6 of anything that protects. A vest that takes plates is
  // rated with the plates it comes with
  armorClass?: number;
  // What is left of that vest's class once the plates are out, 0 for nothing.
  // Only set where it differs
  armorClassNoPlates?: number;
}

type ItemPrices = {
  latest: number;
  avgDay: number;
  symbol?: string;
  rubRate?: number;
  stale?: boolean;
  trader: TraderPrice;
};

type TraderPrice = {
  name: string;
  ruName?: string;
  price: number;
};

export type ItemTask = {
  task: string;
  ruTask?: string;
  count: number;
  inRaid: boolean;
  // "task" (quest) or "hideout" (station upgrade); older data had neither
  kind?: "task" | "hideout";
  // Set when TarkovTracker progress is linked: done = already completed,
  // active = requirement is currently doable, locked = future content
  status?: "done" | "active" | "locked";
};

export class ClientItem extends Item {
  count: number;
  mostRecentlyAddedItem: boolean;

  constructor(item: Item) {
    super();
    this.availableOnFleaMarket = item.availableOnFleaMarket;
    this.id = item.id;
    this.name = item.name;
    this.prices = item.prices;
    this.shortName = item.shortName;
    this.ruName = item.ruName;
    this.ruShortName = item.ruShortName;
    this.slots = item.slots;
    this.tasks = item.tasks;
    this.count = 1;
    this.mostRecentlyAddedItem = false;
    this.icon = item.icon;
    this.fleaUnlockLevel = item.fleaUnlockLevel;
  }
}
