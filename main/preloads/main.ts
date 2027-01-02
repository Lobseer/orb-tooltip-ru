import { contextBridge, ipcRenderer } from "electron";
import IpcConstants from "../../models/IpcConstants";
import { UserConfig } from "../../models/UserConfig";
import type { HotkeyAction } from "../../models/hotkeys";
import type { TrackerValidationResult } from "../../models/TaskData";

declare global {
  interface Window {
    electron: {
      receive: (channel: string, listener: any) => void;
      enableTooltips: () => void;
      getUserConfig: () => Promise<UserConfig>;
      setUserConfig: (config: UserConfig) => Promise<boolean>;
      toggleTooltips: (enabled: boolean) => Promise<boolean>;
      toggleFrameless: (enabled: boolean) => Promise<boolean>;
      toggleAlwaysOnTop: (enabled: boolean) => Promise<boolean>;
      getAllItems: () => Promise<any[]>;
      validateTarkovTrackerToken: (
        token: string
      ) => Promise<TrackerValidationResult>;
      refetchItems: () => Promise<boolean>;
      setHotkey: (action: HotkeyAction, key: string) => Promise<boolean>;
      pauseHotkeys: (paused: boolean) => void;
      // Exposed by the tooltip window's preload only (see ./tooltip.ts)
      onConfigChanged: (callback: (config: UserConfig) => void) => void;
      reportTooltipSize: (size: { width: number; height: number }) => void;
      // Exposed by the quest panel preload only (see ./questpanel.ts)
      setPanelBounds: (
        patch: { y?: number; height?: number; width?: number },
        commit: boolean
      ) => void;
      selectPanelMap: (mapNameId: string | null) => void;
      setPanelOpacity: (opacity: number, commit?: boolean) => void;
      closePanel: () => void;
      requestCalibration: () => void;
      cancelCalibration: () => void;
      openExternal: (url: string) => void;
      toggleMap: () => void;
      toggleScan: () => void;
      forgetQuestTask: (questId: string) => void;
      requestScanStatus: () => void;
      // Exposed by the map window preload only (see ./map.ts)
      setMapBounds: (
        patch: { x?: number; y?: number; width?: number; height?: number },
        commit: boolean
      ) => void;
      closeMap: () => void;
    };
  }
}

contextBridge.exposeInMainWorld("electron", {
  receive: (channel: string, listener: any) => {
    ipcRenderer.on(channel, (event, ...args) => listener(event, ...args));
  },
  enableTooltips: () => {
    ipcRenderer.send(IpcConstants.EnableTooltips);
  },
  getUserConfig: () => {
    return ipcRenderer.invoke(IpcConstants.GetUserConfig);
  },
  setUserConfig: (config: UserConfig) => {
    return ipcRenderer.invoke(IpcConstants.SetUserConfig, config);
  },
  toggleTooltips: (enabled: boolean) => {
    return ipcRenderer.invoke(IpcConstants.ToggleTooltips, enabled);
  },
  toggleFrameless: (enabled: boolean) => {
    return ipcRenderer.invoke(IpcConstants.ToggleFrameless, enabled);
  },
  toggleAlwaysOnTop: (enabled: boolean) => {
    return ipcRenderer.invoke(IpcConstants.ToggleAlwaysOnTop, enabled);
  },
  getAllItems: () => {
    return ipcRenderer.invoke(IpcConstants.GetAllItems);
  },
  validateTarkovTrackerToken: (token: string) => {
    return ipcRenderer.invoke(IpcConstants.ValidateTarkovTrackerToken, token);
  },
  requestCalibration: () => {
    ipcRenderer.send(IpcConstants.RequestScreenCalibration);
  },
  cancelCalibration: () => {
    ipcRenderer.send(IpcConstants.CancelScreenCalibration);
  },
  refetchItems: () => {
    return ipcRenderer.invoke(IpcConstants.RefetchItems);
  },
  setHotkey: (action: HotkeyAction, key: string) => {
    return ipcRenderer.invoke(IpcConstants.SetHotkey, action, key);
  },
  pauseHotkeys: (paused: boolean) => {
    ipcRenderer.send(IpcConstants.PauseHotkeys, paused);
  },
});
