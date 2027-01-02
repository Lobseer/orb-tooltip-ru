/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck
import { hookstate } from "@hookstate/core";
import Item, { ClientItem } from "../../models/Item";
import IpcConstants from "../../models/IpcConstants";

export const PRICE_LIST = hookstate<ClientItem[]>([]);
export const TOOLTIPS_READY = hookstate<boolean | "loading">(false);
export const NO_SCANNING_CONFIG_FOUND = hookstate<boolean>(false);
export const IN_SCREEN_CONFIG = hookstate<boolean>(false);
export const SCREEN_CONFIG_STEP = hookstate<0 | 1 | 2 | 3 | 4 | 5 | 6>(0);
export const ITEM_DATABASE_STATUS = hookstate<-1 | 0 | 1>(0);
export const TRIGGER_SOUND_ON_SCAN_BIT = hookstate<boolean>(false);
export const TRIGGER_SOUND_ON_UP_BIT = hookstate<boolean>(false);
export const TRIGGER_SOUND_ON_EXISTS_BIT = hookstate<boolean>(false);

export function incomingItem(item: Item | null) {
  if (item) {
    const newItem = new ClientItem(item);
    const itemExists = PRICE_LIST.get().some((x) => x.id === item.id);

    PRICE_LIST.set((prevValue) => {
      let existingItem = newItem;
      const checkForExistingItemFilter = [...prevValue].filter(
        (x) => x.id === item.id
      );

      if (checkForExistingItemFilter.length > 0) {
        existingItem = checkForExistingItemFilter[0];
      }

      existingItem.mostRecentlyAddedItem = true;

      return [
        ...prevValue
          .filter((x) => x.id !== existingItem.id)
          .map((x) => {
            return {
              ...x,
              mostRecentlyAddedItem: false,
            };
          }),
        existingItem,
      ];
    });

    // Play different sound based on whether item already existed
    if (itemExists) {
      TRIGGER_SOUND_ON_EXISTS_BIT.set(
        (triggerSoundOnExistsBit) => !triggerSoundOnExistsBit
      );
    } else {
      TRIGGER_SOUND_ON_SCAN_BIT.set(
        (triggerSoundOnScanBit) => !triggerSoundOnScanBit
      );
    }
  }
}

export function addToItemCount(id: string) {
  PRICE_LIST.set((rows) =>
    rows.map((row) => (row.id === id ? { ...row, count: row.count + 1 } : row))
  );
  TRIGGER_SOUND_ON_UP_BIT.set((bit) => !bit);
}

export function removeItemFromPriceList(id: string) {
  PRICE_LIST.set((rows) => rows.filter((row) => row.id !== id));
}

export function enableTooltips() {
  TOOLTIPS_READY.set("loading");
  window.electron.enableTooltips();
}

window.electron.receive(
  IpcConstants.NewTooltipItem,
  (_: never, newItem: Item | null) => {
    incomingItem(newItem);
  }
);

window.electron.receive(IpcConstants.StartScreenConfigure, () => {
  IN_SCREEN_CONFIG.set(true);
  SCREEN_CONFIG_STEP.set(1);
});

window.electron.receive(IpcConstants.EndScreenConfigure, () => {
  IN_SCREEN_CONFIG.set(false);
  SCREEN_CONFIG_STEP.set(0);
});

window.electron.receive(IpcConstants.ScreenConfigureStarted, () => {
  if (IN_SCREEN_CONFIG.get()) {
    SCREEN_CONFIG_STEP.set(2);
  }
});

window.electron.receive(IpcConstants.ScreenConfigureScanningSingleRow, () => {
  if (IN_SCREEN_CONFIG.get()) {
    SCREEN_CONFIG_STEP.set(3);
  }
});

window.electron.receive(IpcConstants.ScreenConfigureScanComplete, () => {
  if (IN_SCREEN_CONFIG.get()) {
    SCREEN_CONFIG_STEP.set(4);
  }
});

window.electron.receive(IpcConstants.ScreenConfigureFailed, (_: never, noTooltip: boolean) => {
  if (IN_SCREEN_CONFIG.get()) {
    SCREEN_CONFIG_STEP.set(noTooltip ? 5 : 6);
  }
});

window.electron.receive(IpcConstants.ScreenConfigureNeeded, () => {
  NO_SCANNING_CONFIG_FOUND.set(true);
});

window.electron.receive(IpcConstants.DisableScreenConfigureNeeded, () => {
  NO_SCANNING_CONFIG_FOUND.set(false);
});

window.electron.receive(IpcConstants.TooltipsReady, () => {
  TOOLTIPS_READY.set(true);
});

let refreshGeneration = 0;
window.electron.receive(IpcConstants.ItemsDatabaseReady, async () => {
  ITEM_DATABASE_STATUS.set(1);
  const generation = ++refreshGeneration;
  if (!PRICE_LIST.get().length) return;
  // Reprice retained rows after a mode change or periodic refresh.
  const catalog: Item[] = await window.electron.getAllItems();
  if (generation !== refreshGeneration) return;
  const byId = new Map(catalog.map(item => [item.id, item]));
  PRICE_LIST.set(rows => rows.map(row => {
    const item = byId.get(row.id);
    if (!item) return { ...row, availableOnFleaMarket: false,
      prices: { latest: 0, avgDay: 0, trader: { name: "N/A", price: 0 } } };
    return { ...row,
      ruName: item.ruName, ruShortName: item.ruShortName,
      prices: item.prices, availableOnFleaMarket: item.availableOnFleaMarket };
  }));
});

window.electron.receive(IpcConstants.ItemsDatabaseFailed, () => {
  ITEM_DATABASE_STATUS.set(-1);
});
