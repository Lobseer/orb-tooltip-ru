import { ChildProcessWithoutNullStreams, spawn } from "child_process";
import { globalShortcut } from "electron";
import fs from "fs";
import path from "path";
import log from "electron-log";
import IpcConstants from "../../models/IpcConstants";

const READ_KEY = "F6";

// Finds where the game draws its tooltip relative to the cursor. The player
// hovers an item and presses F6, as the cursor cannot be on a button of ours
// at the same time. F6 is only taken from the game while that is awaited.
export default class ScreenCalibration {
  private helper: ChildProcessWithoutNullStreams | null = null;

  constructor(private ocrDir: string, private send: (channel: string, ...args: unknown[]) => void) {}

  start(): void {
    if (this.helper) return;
    this.send(IpcConstants.DisableScreenConfigureNeeded);
    this.send(IpcConstants.StartScreenConfigure);

    const helper = spawn(path.join(this.ocrDir, "configure_screen.exe"));
    this.helper = helper;
    let output = "";
    let waiting = false;
    helper.stdout.setEncoding("utf-8");
    helper.stdout.on("data", (data: string) => {
      if (this.helper !== helper) return;
      output += data;
      if (!waiting && output.includes("HOVER OVER ITEM")) {
        waiting = true;
        this.awaitKey(helper);
      }
      const result = /RESULT\|\|(-?\d+)\|\|(-?\d+)\s/.exec(output);
      if (result) this.finish(Number(result[1]), Number(result[2]));
    });
    helper.stderr.on("data", (data) => log.warn(`Calibration: ${data}`));
    helper.on("error", (error) => this.fail(helper, error));
    helper.on("close", (code) => this.fail(helper, `helper closed with code ${code}`));
  }

  cancel(): void {
    this.stop();
    this.send(IpcConstants.EndScreenConfigure);
  }

  private awaitKey(helper: ChildProcessWithoutNullStreams): void {
    const registered = globalShortcut.register(READ_KEY, () => {
      globalShortcut.unregister(READ_KEY);
      this.send(IpcConstants.ScreenConfigureScanningSingleRow);
      helper.stdin.write("NEXT\n");
    });
    if (registered) this.send(IpcConstants.ScreenConfigureStarted);
    else this.fail(helper, `${READ_KEY} is taken by another program`);
  }

  private finish(offsetX: number, offsetY: number): void {
    const { helper } = this;
    // The helper reports 0, 0 when it sees no tooltip next to the cursor
    if (!offsetX || !offsetY) return this.fail(helper, "no tooltip found", true);
    try {
      fs.writeFileSync(path.join(this.ocrDir, "scanningConfig.json"), JSON.stringify({ offsetX, offsetY }));
    } catch (error) {
      return this.fail(helper, error);
    }
    this.stop();
    this.send(IpcConstants.ScreenConfigureScanComplete);
  }

  // Ignores a helper that has already finished or been cancelled
  private fail(helper: ChildProcessWithoutNullStreams | null, reason: unknown, noTooltip = false): void {
    if (!helper || this.helper !== helper) return;
    log.warn("Calibration failed:", reason);
    this.stop();
    this.send(IpcConstants.ScreenConfigureFailed, noTooltip);
  }

  private stop(): void {
    const { helper } = this;
    if (!helper) return;
    this.helper = null;
    globalShortcut.unregister(READ_KEY);
    helper.kill();
  }
}
