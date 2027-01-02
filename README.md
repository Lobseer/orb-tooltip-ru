<div align="center">

<img src="renderer/assets/logo.png" alt="Tarkov Price Checker" width="120">

# Tarkov Price Checker

<a href="README.ru.md"><img src="docs/images/read-in-russian.svg" alt="Читать на русском" height="40"></a>

**Take it or leave it? Tarkov Price Checker tells you right in the raid! Nothing extra, just simple and clear.**

TPC is a free, lightweight, open-source overlay for Escape from Tarkov. It shows prices, ammo stats, armor class and much more right in the game. Works in English and Russian.

Hover an item in Escape from Tarkov and see at once what it is worth and whether you need it. No Alt+Tab.

<img src="docs/images/en/tooltip.png" alt="Tooltip for the AK-74M: flea market price, trader price and the quest that needs it" width="427">

</div>

Works with both the English and the Russian version of the game. The item language is detected automatically, and you can switch the app and its tooltips between English and Russian in the settings.

> On first start the app uses your Windows language: Russian if Windows is in Russian, otherwise usually English. To change it, click the gear and choose the language at the top.

## Features

### Prices, quests and hideout

Hover an item in your stash, at a trader, on the flea market or in a raid. A second tooltip appears next to the game's own:

- **what the whole item is worth**: the flea market average and the best trader offer, plus the price per slot for items larger than 1x1;
- **the quests and hideout upgrades that need it**, and how many. A tick in the circle means the item must be found in raid.

### Ammo stats

Two more boxes appear next to the price of a round or an ammo pack:

<img src="docs/images/en/ammo.png" alt="Tooltip for the M855A1 round with ratings by armor class, damage and penetration" width="398">

- **ARMOR**: a rating against each armor class, from **S** (almost always penetrates) to **F** (useless);
- **DMG**: damage per shot, given per pellet for buckshot (`8×50`). The **S** to **F** rating compares a round only with others of the same caliber;
- **PEN**: the round's penetration power, given per pellet for buckshot.

### Armor class

The armor class appears next to the price of body armor, armor plates, helmets, face shields and protective glasses:

<img src="docs/images/en/armor.png" alt="Tooltip for the 6B43 body armor with its class with and without plates" width="477">

- **CLASS**: the item's class; for armor that takes plates, this is with its stock plates;
- **NO PLATES**: the class of the same armor with the plates taken out. A dash means it gives no protection without them. The app cannot see which plates are inside.

### Search log

The main window collects every item you hover, with the total flea market and trader value. It does not record items while the window is hidden.

- **Add one more**: hover the same kind of item again, or click **+**;
- **Remove one**: click the row;
- **Clear everything**: the Clear button or **F4**. The key works while the window is open. You can change it or turn it off in the settings.

<img src="docs/images/en/main.png" alt="Main window with the search log and totals" width="600">

### Tray

Close or minimize the window and the app stays in the tray while the tooltips keep working. Click the icon to bring the window back. Right-click it for Settings and Exit.

**F1** shows and hides the window from inside the game. You can change it or turn it off in the settings.

### Where prices come from

Prices come from [tarkov.dev](https://tarkov.dev) and refresh every 15 minutes. The flea market price is the **24-hour average**, so it can differ from the cheapest offer in the game.

### Safety

The app only reads the picture on your screen. It does not access the game's files or memory, and it does not press anything in the game. As with any overlay, use it at your own risk and with BSG's rules in mind.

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

1. In the app's settings, click **Calibrate**.
2. In the game, open your stash and hover an item until its name appears.
3. Without moving the mouse, press **F6**. The app then shows "Configuration Complete".
4. Choose Exit in the tray menu and start the app again.

## Troubleshooting

**No tooltip appears.** Check in this order: borderless mode, tooltips enabled, calibration. Keep the cursor on the item until the game's own tooltip appears, because that is what the app reads.

**Some items are not recognized.** The scanner finds the tooltip by its border color. If BSG changes the interface, the app will need an update. Text it could not match is written to `%APPDATA%\Tarkov Price Checker\logs\main.log`.

**There is a trader price but no flea market price.** The item cannot be sold on the flea market, or there is no data for the chosen mode yet. Prices from another mode are never used instead. In seasonal mode, "Old quote" means the data is more than a day old or its date is unknown.

**Loading takes long, or "Fetching Items from Database Failed".** tarkov.dev is unavailable or your connection is slow. The app tries again after a minute.

**Where are the settings?** In `%APPDATA%\Tarkov Price Checker\user-config.json`. If you came from ORBB ToolTip, it may still hold a TarkovTracker token, so do not send it to anyone. If you used ORBB ToolTip before, its settings are copied on the first start. Do not run both apps at once, or you will see two tooltips.

## Credits

This project is a fork of a fork:

1. [flea-tooltip](https://github.com/sammereye/flea-tooltip) by [sammereye](https://github.com/sammereye) is the original app.
2. [ORBB ToolTip](https://github.com/Magicard/orbb-tooltip) by [Magicard](https://github.com/Magicard) is a fork of it, and Tarkov Price Checker is based on that fork.

Thank you to both authors. This app would not exist without their work.

Thanks also to the projects it relies on:

- [tarkov.dev](https://tarkov.dev) for items, prices, quests and hideout data;
- [Escape from Tarkov Wiki](https://escapefromtarkov.fandom.com) for ammo data;
- [Tesseract](https://github.com/tesseract-ocr/tesseract) for text recognition.

## License

[MIT](LICENSE). Third-party libraries are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

Escape from Tarkov is a trademark of Battlestate Games. This is an unofficial fan project, not affiliated with or endorsed by BSG.
