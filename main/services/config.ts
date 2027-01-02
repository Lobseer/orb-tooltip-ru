import { app } from "electron";
import fs from "fs";
import path from "path";
import { Language, UserConfig } from "../../models/UserConfig";

const REMOVED_SETTINGS = [
  "tarkovMarketApiKey",
  "lowestAcceptableScore",
  "borderColorRed",
  "borderColorGreen",
  "borderColorBlue",
  "enableDeleteLowestItem",
  "enableDeleteLastItem",
  "enableIncrementLastItem",
  "enableScreenCalibration",
  "enableMainWindowToggle",
];

export function getUserConfigData(): UserConfig {
  const userDataPath = app.getPath("userData");

  if (userConfigFileDoesNotExist(userDataPath)) {
    createUserConfigFile(userDataPath);
  }

  const fileData = fs.readFileSync(`${userDataPath}/user-config.json`, {
    encoding: "utf-8",
  });
  const userConfig: UserConfig = JSON.parse(fileData);
  // F1 used to have a switch instead of a key of its own
  if ((userConfig as Record<string, unknown>).enableMainWindowToggle === false) {
    userConfig.hotkeys = { toggleWindow: "", ...userConfig.hotkeys };
  }
  // Settings that no longer exist, an API key among them: gone from the file
  // the next time it is saved
  for (const key of REMOVED_SETTINGS) delete (userConfig as Record<string, unknown>)[key];
  // Settings copied from ORBB ToolTip have no language
  userConfig.language ??= systemLanguage();
  return userConfig;
}

export function setUserConfigData(userConfig: UserConfig): void {
  const userDataPath = app.getPath("userData");
  if (userConfigFileDoesNotExist(userDataPath)) {
    createUserConfigFile(userDataPath);
  }

  const userData = JSON.stringify(userConfig);
  fs.writeFileSync(`${userDataPath}/user-config.json`, userData);
}

// The first of the user's Windows languages that the app has, or English
function systemLanguage(): Language {
  const languages = app.getPreferredSystemLanguages().map((tag) => tag.split("-")[0].toLowerCase());
  return languages.find((lang): lang is Language => lang === "ru" || lang === "en") ?? "en";
}

function userConfigFileDoesNotExist(userDataPath: string): boolean {
  return !fs.existsSync(`${userDataPath}/user-config.json`);
}

function createUserConfigFile(userDataPath: string): void {
  // The app used to be ORBB ToolTip and kept its settings under that name
  const previous = path.join(app.getPath("appData"), "tarkov-price-tooltip", "user-config.json");
  if (fs.existsSync(previous)) {
    fs.copyFileSync(previous, `${userDataPath}/user-config.json`);
    return;
  }

  const newUserConfig: UserConfig = {
    language: systemLanguage(),
    mainWindow: {
      width: 600,
      height: 400,
      x: null,
      y: null,
    },
    soundEnabled: false,
    soundVolume: 1.0,
    enableTooltips: false,
    isFrameless: false,
    enableAlwaysOnTop: false,
    tarkovTrackerApiToken: "",
    usePveMode: false,
    gameMode: "regular",
    showPerSlotPrice: true,
    enableQuestPanel: true,
    questPanelHotkey: "'",
    eftLogsPath: "",
    questScanHotkey: "]",
    mapHotkey: "[",
    syncToTracker: true,
  };

  fs.writeFileSync(
    `${userDataPath}/user-config.json`,
    JSON.stringify(newUserConfig)
  );
}
