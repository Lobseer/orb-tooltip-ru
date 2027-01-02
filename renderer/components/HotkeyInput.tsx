import React, { useEffect, useRef, useState } from "react";
import { HotkeyAction, hotkeyLabel, HotkeyProblem, Hotkeys, readHotkey } from "../../models/hotkeys";
import { TextKey } from "../../models/i18n";
import { classNames } from "../../utils";
import { useLanguage } from "../state/language";

const PROBLEMS: Record<HotkeyProblem | "duplicate" | "taken", TextKey> = {
  modifier: "Add Ctrl or Alt to this key",
  calibration: "F6 is needed for calibration",
  unsupported: "This key cannot be used",
  duplicate: "The other hotkey already uses this key",
  taken: "Another program is using this key",
};

// A setting for one hotkey: click it, then press the new key
export default function HotkeyInput({
  action,
  title,
  description,
  hotkeys,
  onChange,
}: {
  action: HotkeyAction;
  title: string;
  description: string;
  hotkeys: Hotkeys;
  onChange: (hotkeys: Hotkeys) => void;
}) {
  const { t } = useLanguage();
  const [waiting, setWaiting] = useState(false);
  const [problem, setProblem] = useState<keyof typeof PROBLEMS | null>(null);
  const waitingRef = useRef(false);
  const key = hotkeys[action];

  const wait = (next: boolean) => {
    if (waitingRef.current === next) return;
    waitingRef.current = next;
    setWaiting(next);
    window.electron.pauseHotkeys(next);
  };
  // Settings can be closed while waiting
  useEffect(() => () => wait(false), []);

  const save = async (next: string) => {
    wait(false);
    const saved = await window.electron.setHotkey(action, next);
    setProblem(saved ? null : "taken");
    if (saved) onChange({ ...hotkeys, [action]: next });
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (!waiting) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.repeat) return;
    if (event.code === "Escape") {
      setProblem(null);
      return wait(false);
    }
    const read = readHotkey(event);
    if (!read) return;
    if ("problem" in read) return setProblem(read.problem);
    const used = Object.entries(hotkeys).some(([other, value]) => other !== action && value === read.key);
    if (used) return setProblem("duplicate");
    void save(read.key);
  };

  return (
    <div className="flex items-center justify-between gap-3">
      <div>
        <span className="text-sm font-medium">{title}</span>
        <p className={classNames("text-xs", problem ? "text-red-400" : "text-surface-400")}>
          {problem ? t(PROBLEMS[problem]) : waiting ? t("Esc to cancel") : description}
        </p>
      </div>
      <div className="shrink-0 flex items-center gap-1">
        {key && !waiting && (
          <button
            onClick={() => save("")}
            title={t("Turn off")}
            aria-label={`${title}: ${t("Turn off")}`}
            className="w-6 h-6 flex items-center justify-center rounded text-surface-500 hover:text-white transition-colors"
          >
            <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        )}
        <button
          onClick={() => {
            setProblem(null);
            wait(true);
          }}
          onKeyDown={onKeyDown}
          onBlur={() => wait(false)}
          aria-label={`${title}: ${key ? hotkeyLabel(key) : t("Off")}`}
          className={classNames(
            "min-w-[4.5rem] px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap",
            waiting
              ? "border-accent-500 bg-surface-900 text-white outline-none"
              : "border-surface-600 bg-surface-700 text-surface-200 hover:bg-surface-600"
          )}
        >
          {waiting ? t("Press a key") : key ? hotkeyLabel(key) : t("Off")}
        </button>
      </div>
    </div>
  );
}
