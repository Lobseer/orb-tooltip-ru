import type { ForgeConfig } from "@electron-forge/shared-types";
import { MakerSquirrel } from "@electron-forge/maker-squirrel";
import { MakerZIP } from "@electron-forge/maker-zip";
import { MakerDeb } from "@electron-forge/maker-deb";
import { MakerRpm } from "@electron-forge/maker-rpm";
import { AutoUnpackNativesPlugin } from "@electron-forge/plugin-auto-unpack-natives";
import { VitePlugin } from "@electron-forge/plugin-vite";

// Vite bundles everything except koffi, whose native library has to stay a
// file. It carries one for every platform; ship only the loader and ours.
const KOFFI = "/node_modules/koffi";
const PACKAGED = [
  "/.vite",
  "/package.json",
  `${KOFFI}/package.json`,
  `${KOFFI}/index.js`,
  `${KOFFI}/LICENSE.txt`,
  `${KOFFI}/build/koffi/win32_x64/koffi.node`,
];
// Keeps a listed path, what is inside it and the folders leading to it
const isPackaged = (file: string) =>
  PACKAGED.some((kept) => file === kept || file.startsWith(`${kept}/`) || kept.startsWith(`${file}/`));

const config: ForgeConfig = {
  packagerConfig: {
    asar: true,
    ignore: (file) => !!file && !isPackaged(file),
    electronZipDir: process.env.TPC_ELECTRON_ZIP_DIR,
    extraResource: [
      // Both language models ship beside ocr_cpp.exe.
      process.env.TPC_OCR_DIR || "lib/ocr",
      "LICENSE",
      "icon.ico",
      "maps",
      // "renderer/assets/item-scanned.wav",
      // "renderer/assets/item-upped.wav",
    ],
    name: "TarkovPriceChecker",
    icon: "icon.ico",
  },
  rebuildConfig: {},
  makers: [
    new MakerSquirrel({}),
    new MakerZIP({}, ["darwin", "win32"]),
    new MakerRpm({}),
    new MakerDeb({}),
  ],
  plugins: [
    new AutoUnpackNativesPlugin({}),
    new VitePlugin({
      build: [
        { entry: "main/index.ts", config: "vite.main.config.mts", target: "main" },
        ...["main", "tooltip", "questpanel", "map"].map((name) => ({
          entry: `main/preloads/${name}.ts`,
          config: "vite.main.config.mts",
          target: "preload" as const,
        })),
      ],
      // Serves and builds every page in renderer/, not just the main window
      renderer: [{ name: "main_window", config: "vite.renderer.config.mts" }],
    }),
  ],
};

export default config;
