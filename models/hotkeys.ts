import { UserConfig } from "./UserConfig";

export type HotkeyAction = "toggleWindow" | "clearLog";
// Electron accelerators such as "F4" or "Ctrl+K"; empty means turned off
export type Hotkeys = Record<HotkeyAction, string>;

export const HOTKEY_ACTIONS: HotkeyAction[] = ["toggleWindow", "clearLog"];

const DEFAULTS: Hotkeys = { toggleWindow: "F1", clearLog: "F4" };

export function getHotkeys(config: UserConfig | null | undefined): Hotkeys {
  return { ...DEFAULTS, ...config?.hotkeys };
}

// Keys by KeyboardEvent.code, so they do not depend on the keyboard language.
// A hotkey is taken from every program, so keys that are typed with need Ctrl
// or Alt as well
const ALONE: Record<string, string> = {
  Insert: "Insert", Home: "Home", End: "End", PageUp: "PageUp", PageDown: "PageDown",
  NumpadAdd: "numadd", NumpadSubtract: "numsub", NumpadMultiply: "nummult",
  NumpadDivide: "numdiv", NumpadDecimal: "numdec",
};
const WITH_MODIFIER: Record<string, string> = {
  Space: "Space", Tab: "Tab", Enter: "Enter", Backspace: "Backspace", Delete: "Delete",
  ArrowUp: "Up", ArrowDown: "Down", ArrowLeft: "Left", ArrowRight: "Right",
  Backquote: "`", Minus: "-", Equal: "=", BracketLeft: "[", BracketRight: "]",
  Backslash: "\\", Semicolon: ";", Quote: "'", Comma: ",", Period: ".", Slash: "/",
};

type KeyPress = Pick<KeyboardEvent, "code" | "ctrlKey" | "altKey" | "shiftKey" | "metaKey">;
export type HotkeyProblem = "modifier" | "calibration" | "unsupported";

// What a key press would be as a hotkey. Null while only Ctrl, Alt or Shift
// is held, as the rest is still to come
export function readHotkey(press: KeyPress): { key: string } | { problem: HotkeyProblem } | null {
  const { code, ctrlKey, altKey, shiftKey, metaKey } = press;
  if (/^(Control|Alt|Shift|Meta)/.test(code)) return null;
  const alone = /^F\d+$/.test(code) ? code : /^Numpad\d$/.test(code) ? `num${code.slice(6)}` : ALONE[code];
  const typed = /^(Key|Digit)(.)$/.exec(code)?.[2] ?? WITH_MODIFIER[code];
  // Windows keeps the Windows key and these two to itself
  if (metaKey || (altKey && !ctrlKey && (code === "F4" || code === "Tab")) || !(alone ?? typed)) {
    return { problem: "unsupported" };
  }
  if (!alone && !ctrlKey && !altKey) return { problem: "modifier" };
  const key = [ctrlKey && "Ctrl", altKey && "Alt", shiftKey && "Shift", alone ?? typed].filter(Boolean).join("+");
  return key === "F6" ? { problem: "calibration" } : { key };
}

const VIRTUAL_KEYS: Record<string, number> = {
  Backspace: 0x08, Tab: 0x09, Enter: 0x0d, Space: 0x20, PageUp: 0x21, PageDown: 0x22, End: 0x23, Home: 0x24,
  Left: 0x25, Up: 0x26, Right: 0x27, Down: 0x28, Insert: 0x2d, Delete: 0x2e,
  nummult: 0x6a, numadd: 0x6b, numsub: 0x6d, numdec: 0x6e, numdiv: 0x6f,
  ";": 0xba, "=": 0xbb, ",": 0xbc, "-": 0xbd, ".": 0xbe, "/": 0xbf, "`": 0xc0, "[": 0xdb, "\\": 0xdc, "]": 0xdd, "'": 0xde,
};

// The Windows code of a hotkey's own key, without Ctrl, Alt or Shift
export function virtualKey(hotkey: string): number {
  const key = hotkey.split("+").pop();
  const numbered = /^(F|num)(\d+)$/.exec(key);
  if (numbered) return (numbered[1] === "F" ? 0x6f : 0x60) + Number(numbered[2]);
  return VIRTUAL_KEYS[key] ?? key.charCodeAt(0);
}

const NUMPAD: Record<string, string> = { numadd: "Num +", numsub: "Num -", nummult: "Num *", numdiv: "Num /", numdec: "Num ." };

export function hotkeyLabel(key: string): string {
  return key.replace(/num(\d|[a-z]+)$/, (name, digit) => NUMPAD[name] ?? `Num ${digit}`);
}
