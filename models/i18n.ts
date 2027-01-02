// Interface text and name selection for the two supported languages. The
// English text is the key, so a missing entry is a type error, not a blank.
import Item, { ItemTask } from "./Item";
import { Language } from "./UserConfig";
import { numberWithCommas } from "../utils";

const RU = {
  // Overlay
  "Old quote": "Старая цена",
  "lvl {n}": "ур. {n}",
  "/slot": "/слот",
  "Unavailable on Flea": "Недоступно на барахолке",
  "+{n} more": "ещё {n}",
  "(later)": "(позже)",
  ARMOR: "БРОНЯ",
  DMG: "УРОН",
  PEN: "ПРОБИТИЕ",
  CLASS: "КЛАСС",
  "NO PLATES": "БЕЗ ПЛИТ",

  // Main window
  "Initial Screen Calibration Needed": "Требуется калибровка экрана",
  "The scanner has to learn where the game shows its tooltips on your screen. It takes about 30 seconds.":
    "Приложению нужно узнать, где игра показывает подсказки на вашем экране. Это займёт около 30 секунд.",
  Calibrate: "Калибровать",
  Cancel: "Отмена",
  "Try again": "Повторить",
  "Calibration Failed": "Калибровка не удалась",
  "No item tooltip was found next to the cursor, so nothing was changed. Keep the cursor still on an item until the game shows its name, then press F6.":
    "Рядом с курсором нет подсказки предмета, поэтому ничего не изменилось. Держите курсор на предмете, пока игра не покажет его название, затем нажмите F6.",
  "Calibration could not run, so nothing was changed. Another program may be using F6, or an antivirus may be blocking the app.":
    "Калибровка не запустилась, поэтому ничего не изменилось. Возможно, клавишу F6 использует другая программа или приложение блокирует антивирус.",
  "Fetching Item Prices from Database": "Загрузка цен на предметы",
  "Fetching Items from Database Failed": "Не удалось загрузить предметы",
  "Please try restarting the application and trying again or try again later.":
    "Перезапустите приложение или повторите попытку позже.",
  "Screen Configuration Initializing": "Подготовка к калибровке",
  "Screen Configuration Started": "Калибровка началась",
  "Please hover over any item with the item's tooltip visible as shown below then press F6.":
    "Наведите курсор на любой предмет, чтобы появилась его подсказка, как показано ниже, и нажмите F6.",
  "Scanning Single Row Dimensions": "Определение размеров строки",
  "DON'T MOVE YOUR MOUSE": "НЕ ДВИГАЙТЕ МЫШЬ",
  "Configuration Complete": "Калибровка завершена",
  "PLEASE RESTART THIS APPLICATION TO SAVE CHANGES (TRAY ICON > EXIT, THEN START IT AGAIN)":
    "ПЕРЕЗАПУСТИТЕ ПРИЛОЖЕНИЕ, ЧТОБЫ ПРИМЕНИТЬ ИЗМЕНЕНИЯ (ЗНАЧОК В ТРЕЕ > ВЫХОД, ЗАТЕМ ЗАПУСК)",
  "If you are still running into issues, open an issue on GitHub (Settings > help).":
    "Если проблема осталась, сообщите о ней на GitHub (Настройки > Справка).",
  "LVL {n}": "УР. {n}",
  "Search log": "Журнал поиска",
  Clear: "Очистить",
  "click a row to remove one": "нажмите на строку, чтобы убрать один",
  "Hover an item in the game with the tooltip open and it lands here.":
    "Наведите курсор на предмет в игре, и он появится здесь.",
  "Market total": "Барахолка, всего",
  "Trader total": "Торговцы, всего",
  "Last scanned": "Последний предмет",
  "Lowest value": "Самый дешёвый",
  "Add one more": "Добавить ещё один",
  "Click to remove one": "Нажмите, чтобы убрать один",
  Market: "Барахолка",
  Trader: "Торговец",
  "n/a": "нет",

  // Tray menu
  "Open Tarkov Price Checker": "Открыть Tarkov Price Checker",
  Exit: "Выход",

  // Settings
  Settings: "Настройки",
  Help: "Справка",
  "Close settings": "Закрыть настройки",
  "Keyboard Shortcuts": "Горячие клавиши",
  "Need help?": "Нужна помощь?",
  "For help or more info about the project, see": "Помощь и сведения о проекте:",
  "Made by Sammer": "Автор: Sammer",
  "Sound Effects": "Звуковые эффекты",
  "Play a sound when items are scanned": "Звук при сканировании предмета",
  Volume: "Громкость",
  "Enable Tooltips": "Включить подсказки",
  "Show item price tooltips when hovering over items in-game":
    "Показывать цену при наведении на предмет в игре",
  "Frameless Mode": "Окно без рамки",
  "Hide the window frame and title bar": "Скрыть рамку и заголовок окна",
  "Always On Top": "Поверх всех окон",
  "Keep the application window above all other windows. Toggle off and on to force refresh.":
    "Держать окно приложения поверх остальных. Если не сработало, выключите и включите снова.",
  "Game Mode": "Режим игры",
  "Which flea market to price from: regular PvP, the seasonal PvP wipe, or PvE":
    "Цены какой барахолки показывать: обычный PvP, сезонный PvP или PvE",
  PvP: "PvP",
  "Season PvP": "Сезон PvP",
  PvE: "PvE",
  "Show Price Per Slot": "Цена за слот",
  "Tooltips always show what the whole item sells for; this adds the value per inventory slot for items bigger than 1x1":
    "Кроме полной цены показывать цену за один слот для предметов больше 1x1",
  "Show or Hide This Window": "Показать или скрыть это окно",
  "Works from inside the game": "Работает и во время игры",
  "Press a key": "Нажмите клавишу",
  "Esc to cancel": "Esc — отмена",
  "Turn off": "Отключить",
  "Add Ctrl or Alt to this key": "К этой клавише нужно добавить Ctrl или Alt",
  "F6 is needed for calibration": "F6 нужна для калибровки",
  "This key cannot be used": "Эту клавишу назначить нельзя",
  "The other hotkey already uses this key": "Эта клавиша уже назначена другому действию",
  "Another program is using this key": "Эту клавишу использует другая программа",
  "Clear Search Log": "Очистить журнал",
  "This key works while the app window is open": "Клавиша работает, пока окно приложения открыто",
  Off: "Выкл.",
  "Screen Calibration": "Калибровка экрана",
  "Only needed if tooltips do not appear in the game":
    "Нужна, только если в игре не появляются подсказки",
};

export type TextKey = keyof typeof RU;

export function translate(lang: Language, key: TextKey, n?: number): string {
  const text = lang === "ru" ? RU[key] : key;
  return n === undefined ? text : text.replace("{n}", String(n));
}

// "12,345" reads as a decimal in Russian, which groups with a space
export function formatNumber(lang: Language, value: number): string {
  const text = String(numberWithCommas(value ?? 0));
  return lang === "ru" ? text.replace(/,/g, "\u00a0") : text;
}

// Names come from tarkov.dev in both languages. English is the fallback for
// anything it has no Russian name for, or if that download failed.
export function itemShortName(lang: Language, item: Pick<Item, "shortName" | "ruShortName">): string {
  return (lang === "ru" && item.ruShortName) || item.shortName;
}

export function traderName(lang: Language, trader?: Item["prices"]["trader"]): string {
  return (lang === "ru" && trader?.ruName) || trader?.name || "";
}

export function taskName(lang: Language, task: Pick<ItemTask, "task" | "ruTask">): string {
  return (lang === "ru" && task.ruTask) || task.task;
}
