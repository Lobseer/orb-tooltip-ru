<div align="center">

<img src="renderer/assets/logo.png" alt="Tarkov Price Checker" width="120">

# Tarkov Price Checker

**English** · [Русский](README.ru.md)

**Hover an item in Escape from Tarkov and see at once what it is worth and whether you need it. No Alt+Tab.**

<img src="docs/images/en/tooltip.png" alt="Tooltip for the AK-74M: flea market price, trader price and the quest that needs it" width="427">

</div>

Works with both the English and the Russian version of the game. The item language is detected automatically, and you can switch the app and its tooltips between English and Russian in the settings.

> On first start the app uses your Windows language: Russian if Windows is in Russian, otherwise usually English. To change it, click the gear and choose the language at the top.

## Features

**Item tooltips.** Hover an item in your stash, at a trader, on the flea market or in a raid. A second tooltip appears next to the game's own:

- **what the whole item is worth**: the flea market average and the best trader offer, plus the price per slot for items larger than 1x1;
- **the quests and hideout upgrades that need it**, and how many. A tick in the circle means the item must be found in raid.

**Ammo stats.** Two more boxes appear next to the price of a round or an ammo pack:

<img src="docs/images/en/ammo.png" alt="Tooltip for the M855A1 round with ratings by armor class, damage and penetration" width="398">

- **ARMOR**: a rating against each armor class, from **S** (almost always penetrates) to **F** (useless);
- **DMG**: damage per shot, given per pellet for buckshot (`8×50`). The **S** to **F** rating compares a round only with others of the same caliber;
- **PEN**: the round's penetration power, given per pellet for buckshot.

**Armor class.** The armor class appears next to the price of body armor, armor plates, helmets, face shields and protective glasses:

<img src="docs/images/en/armor.png" alt="Tooltip for the 6B43 body armor with its class with and without plates" width="477">

- **CLASS**: the item's class; for armor that takes plates, this is with its stock plates;
- **NO PLATES**: the class of the same armor with the plates taken out. A dash means it gives no protection without them. The app cannot see which plates are inside.

**Search log.** The main window collects every item you hover, with the total flea market and trader value. It does not record items while the window is hidden.

<img src="docs/images/en/main.png" alt="Main window with the search log and totals" width="600">

**Tray.** Close or minimize the window and the app stays in the tray while the tooltips keep working. Click the icon to bring the window back. Right-click it for Settings and Exit.

Prices come from [tarkov.dev](https://tarkov.dev) and refresh every 15 minutes. The flea market price is the **24-hour average**, so it can differ from the cheapest offer in the game.

The app only reads the picture on your screen. It does not access the game's files or memory, and it does not press anything in the game. As with any overlay, use it at your own risk and with BSG's rules in mind.

### Differences from the original

This is a fork of [ORBB ToolTip](https://github.com/Magicard/orbb-tooltip). The quest panel, the map, game log reading and TarkovTracker sync are turned off here. They are described in the [original README](https://github.com/Magicard/orbb-tooltip#readme).

## Installation

You need 64-bit Windows 10 or 11.

1. Open the [releases page](https://github.com/Lobseer/Tarkov-Price-Checker/releases) and download one of these:
   - `TarkovPriceChecker-Portable-x64.zip`: extract the whole folder and run `TarkovPriceChecker.exe`. It needs [Microsoft Visual C++ x64](https://aka.ms/vs/17/release/vc_redist.x64.exe), which most PCs already have;
   - `TarkovPriceChecker-Setup-x64.exe`: an installer for the current user. It adds Visual C++ if it is missing.
2. In Tarkov's graphics settings, set the screen mode to **Borderless**. The overlay cannot appear over exclusive fullscreen. If you have several monitors, keep the game on the primary one.
3. In the app, click the gear and turn on **Enable Tooltips**.
4. Choose your **Game Mode** there too: PvP, Season PvP or PvE. Prices differ a lot between them.

<img src="docs/images/en/settings.png" alt="Settings: language, tooltips and game mode" width="590">

Before updating, quit the app with Exit in the tray menu.

> The builds are not signed, so Windows may show a warning. ClamAV reports `Win.Packed.Mikey-9859688-0` in `TarkovPriceChecker.exe`. This is a false positive: it reports the same for the original Electron 32.1.2 file. Each release build checks that the program's code matches the official one. If your antivirus reports anything else, do not run the file.

### Calibration

Only needed if tooltips do not appear.

1. Open your stash and hover an item until the game shows its name.
2. Press **F6**.
3. Without moving the mouse, press **F6** again and wait for "Configuration Complete".
4. Choose Exit in the tray menu and start the app again.

## Hotkeys

| Key | Action |
| --- | --- |
| **F1** | Show or hide the app window |
| **F2** | Remove the lowest-value item from the log |
| **F3** | Remove the last item |
| **F4** | Add one more of the last item |
| **F6** | Screen calibration |
| **Ctrl + middle mouse button** | Open the ammo chart for that caliber on eft-ammo.com |
| **F12** | Developer tools |

F1 to F6 can be turned off in the settings.

## Troubleshooting

**No tooltip appears.** Check in this order: borderless mode, tooltips enabled, calibration. Keep the cursor on the item until the game's own tooltip appears, because that is what the app reads.

**Some items are not recognized.** The scanner finds the tooltip by its border color. If BSG changes the interface, the app will need an update. Text it could not match is written to `%APPDATA%\Tarkov Price Checker\logs\main.log`.

**There is a trader price but no flea market price.** The item cannot be sold on the flea market, or there is no data for the chosen mode yet. Prices from another mode are never used instead. In seasonal mode, "Old quote" means the data is more than a day old or its date is unknown.

**Loading takes long, or "Fetching Items from Database Failed".** tarkov.dev is unavailable or your connection is slow. The app tries again after a minute.

**Where are the settings?** In `%APPDATA%\Tarkov Price Checker\user-config.json`. If you came from ORBB ToolTip, it may still hold a TarkovTracker token, so do not send it to anyone. If you used ORBB ToolTip before, its settings are copied on the first start. Do not run both apps at once, or you will see two tooltips.

## How it works

1. A small program, `ocr_cpp.exe` (Tesseract OCR), looks for the border of the game's tooltip near the cursor and reads the item name.
2. The main Electron process finds the item by its English or Russian name, allowing for typical reading errors, and looks up prices, quests and hideout upgrades from `json.tarkov.dev`.
3. A transparent window over the game shows the result next to the cursor.

## For developers

### Running and testing

You need Windows and Node.js 22.13 or newer. The app is built with [Vite](https://vite.dev) through Electron Forge.

```powershell
npm ci
npm start                  # run in development
npm run package            # build the app folder in out/TarkovPriceChecker-win32-x64

node -r ts-node/register/transpile-only --test tests/tooltip.cjs
npx --no-install tsc --noEmit
```

With `npm start`, interface changes appear immediately. If they do not, check whether an antivirus or ad blocker (such as AdGuard) is adding its scripts to `localhost` pages.

If you use calibration, repeat it after each new build.

### Publishing a release

The version is stored in `package.json`, and the tag must match it. `npm version` changes the number and creates the commit and the tag:

```powershell
npm version patch          # 1.6.0 → 1.6.1; use minor for new features
git push origin main --follow-tags
```

GitHub Actions runs the tests, builds the app, scans it with ClamAV and loads both language models on Windows. The zip and the installer then appear on a **draft** release. Check it and press **Publish release**. A published release is never overwritten.

The process is defined in [windows-release.yml](.github/workflows/windows-release.yml), and the accepted antivirus false positive in [check-scan.mjs](scripts/check-scan.mjs).

### Building the scanner

`ocr_cpp.exe` and `configure_screen.exe` are included in `lib/ocr`. They were built with LLVM-MinGW, using the same options as [build-windows-ci.sh](scripts/build-windows-ci.sh). For each release, GitHub rebuilds them from source.

After changing the code in `lib/ocr_cpp` or `lib/configure_screen`, you can also build them with Visual Studio 2022 Build Tools (with the C++ components) and [vcpkg](https://github.com/microsoft/vcpkg). The result is written to `lib/ocr`:

```powershell
vcpkg install tesseract:x64-windows
vcpkg integrate install
msbuild lib\ocr_cpp\ocr_cpp.vcxproj /p:Configuration=Release /p:Platform=x64 /p:PlatformToolset=v143
msbuild lib\configure_screen\configure_screen.vcxproj /p:Configuration=Release /p:Platform=x64 /p:PlatformToolset=v143
```

To check the language models, run this in `lib/ocr`:

```powershell
.\ocr_cpp.exe --check-languages
```

The Russian model comes from [tessdata_fast](https://github.com/tesseract-ocr/tessdata_fast/blob/87416418657359cb625c412a48b6e1d6d41c29bd/rus.traineddata), SHA-256 `e16e5e036cce1d9ec2b00063cf8b54472625b9e14d893a169e2b0dedeb4df225`.

### Building the installer locally

You do not normally need this, because GitHub builds the installer. To do it yourself:

1. Install NSIS 3.11 and add `makensis` to PATH. The official Windows version lacks the 64-bit `amd64-unicode` modules. You can take them from the `Stubs` and `Plugins` folders of Debian's `nsis-common` 3.11 package.
2. Download [Visual C++ x64](https://download.visualstudio.microsoft.com/download/pr/ced55bd0-7b56-4221-832d-ba87f2f40e8c/CC0FF0EB1DC3F5188AE6300FAEF32BF5BEEBA4BDD6E8E445A9184072096B713B/VC_redist.x64.exe) and save it as `out/VC_redist.x64.exe`. The script verifies its checksum.
3. Run `npm run package`, then `node scripts/windows-setup.mjs`. The result appears in `out/setup`.

`TPC_OCR_DIR` sets a different scanner folder (it must be named `ocr`), and `TPC_ELECTRON_ZIP_DIR` a folder with an already downloaded Electron archive.

### Updating the ammo table

```powershell
npm run generate:ammo
```

This reads the [Ballistics table on the wiki](https://escapefromtarkov.fandom.com/wiki/Ballistics) and updates `models/ammoEffectiveness.generated.ts`. [ammo-data.yml](.github/workflows/ammo-data.yml) can do this weekly and open a pull request. GitHub turns off scheduled workflows in forks, so enable it on the Actions tab, and also turn on **Settings → Actions → General → Allow GitHub Actions to create and approve pull requests**.

## Credits and licenses

The original app is by [sammereye](https://github.com/sammereye/flea-tooltip), developed further by [Magicard](https://github.com/Magicard/orbb-tooltip). Item, price, quest and hideout data comes from [tarkov.dev](https://tarkov.dev), and ammo data from the [Escape from Tarkov Wiki](https://escapefromtarkov.fandom.com). Text recognition by [Tesseract](https://github.com/tesseract-ocr/tesseract). Third-party libraries are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). [MIT license](LICENSE).

Escape from Tarkov is a trademark of Battlestate Games. This is an unofficial fan project, not affiliated with or endorsed by BSG.
