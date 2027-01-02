import { BrowserWindow, globalShortcut } from "electron";
import log from "electron-log";
import { getHotkeys, HOTKEY_ACTIONS, HotkeyAction, virtualKey } from "../../models/hotkeys";
import { getUserConfigData, setUserConfigData } from "./config";

const RELEASE_POLL_MS = 30;

// The keys that work while the game has the keyboard
export default class GlobalHotkeys {
  private active = new Map<HotkeyAction, string>();
  private held = new Set<HotkeyAction>();
  private paused = false;

  constructor(
    private getWindow: () => BrowserWindow,
    private run: Record<HotkeyAction, () => void>,
    private isKeyDown: (virtualKey: number) => boolean
  ) {}

  // For every main window, including the one Frameless Mode replaces it with
  watch(win: BrowserWindow): void {
    win.on("show", () => this.apply());
    win.on("hide", () => this.apply());
    // Never leave them off because Settings was left waiting for a key
    win.on("blur", () => this.pause(false));
    this.apply();
  }

  // While Settings waits for a key, or pressing a current one would run it
  pause(paused: boolean): void {
    if (this.paused === paused) return;
    this.paused = paused;
    this.apply();
  }

  // False, and nothing changes, if another program already has the key
  set(action: HotkeyAction, key: string): boolean {
    const config = getUserConfigData();
    const previous = config.hotkeys;
    setUserConfigData({ ...config, hotkeys: { ...previous, [action]: key } });
    this.paused = false;
    this.apply();
    if (!key || this.active.get(action) === key) return true;
    setUserConfigData({ ...config, hotkeys: previous });
    this.apply();
    return false;
  }

  // Only touches keys that change: one registered again while it is held down
  // counts as pressed again
  private apply(): void {
    const keys = getHotkeys(getUserConfigData());
    const wanted = (action: HotkeyAction) => {
      // With the window hidden the log is neither seen nor filled, so the key
      // is left to the game
      const off = this.paused || (action === "clearLog" && !this.getWindow().isVisible());
      return off ? "" : keys[action];
    };
    for (const [action, key] of this.active) {
      if (wanted(action) === key) continue;
      globalShortcut.unregister(key);
      this.active.delete(action);
    }
    for (const action of HOTKEY_ACTIONS) {
      const key = wanted(action);
      if (!key || this.active.has(action)) continue;
      if (this.register(key, () => this.press(action, key))) this.active.set(action, key);
      else log.warn(`Hotkey ${key} is taken by another program`);
    }
  }

  private press(action: HotkeyAction, key: string): void {
    // Windows repeats a key that is held down
    if (this.held.has(action)) return;
    this.held.add(action);
    const timer = setInterval(() => {
      if (this.isKeyDown(virtualKey(key))) return;
      clearInterval(timer);
      this.held.delete(action);
    }, RELEASE_POLL_MS);
    // Showing or hiding the window changes the hotkeys, and changing them
    // while Electron is still reporting this one makes it report it forever
    setImmediate(this.run[action]);
  }

  private register(key: string, run: () => void): boolean {
    try {
      return globalShortcut.register(key, run);
    } catch (error) {
      // Not a key, for example after the settings file was edited by hand
      log.warn(`Hotkey ${key} is not valid`, error);
      return false;
    }
  }
}
