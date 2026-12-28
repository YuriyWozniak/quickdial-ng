# Screenshots

Makes the pictures in the repository's [`screenshots/`](../../screenshots/) folder: the main set, which the main README shows, the pictures made for addons.mozilla.org in its `amo/` subfolder, and more views for the website ([qdng.srv.if.ua](https://qdng.srv.if.ua)) in `website/`.

Like the tests, it doesn't need Firefox. It downloads one file, the outline icon set from this project's GitHub releases, for the picture of the icon picker. It runs the extension's own pages from `src/` in Chromium (Playwright), against the simulated Firefox API of the test harness ([`../mock.js`](../mock.js)), so the screenshots always show the current code. The pages are drawn inside a browser window (tabs and toolbar, like the current Firefox on Windows, without its logo), so they look the way people see them.

## Run

Once, in the `test` folder: `npm ci` (see [test/README.md](../README.md)). Then, in the `test` folder:

```
npm run screenshots
```

or `node screenshots/make-screenshots.js --out <folder>` to write somewhere else. It overwrites the PNG files in the output folder and its `amo` and `website` subfolders, prints each file name as it saves it, and ends with `Done` (exit code 0), or with the page errors it saw (exit code 1). A run takes about two minutes.

## What it makes

All pictures are 2560×1600, so text stays sharp when the website or AMO scales them down: a 1600×1000 window at 1.6 device pixels per CSS pixel, and for the AMO set a 1280×800 window at 2, where everything is a quarter larger. The light and dark ones come from the browser's colour scheme, as in Firefox.

Main set (`screenshots/`):

| File | Shows |
|---|---|
| `dial-desktop.png` | Desktop icons on a night wallpaper: square tiles, no borders, icons in columns at the edges, folders, one icon hovered (built-in theme Desktop and a wallpaper) |
| `dial-zones.png` | A 8×12 grid with the sites grouped in its corners and room between them, dark-mode pages (built-in theme Plum) |
| `dial-categories.png` | The same groups as categories, each with folders for the rest of its sites |
| `dial-folder.png` | The "Servers" folder of the categories opened, with the Back tile |
| `dial-anori.png` | The usual speed dial: light sites in the built-in Anori theme, one tile lifted on hover |
| `settings.png` | Settings › Themes, light on the left and dark on the right, with all the built-in themes and one of the user's own, Desktop (day) |
| `properties.png` | Bookmark properties over the zoned dial, dark |

AMO set (`screenshots/amo/`). AMO shows these with `dial-desktop.png` and `website/dial-retro-pc.png`; the order and the captions are in [release/amo-listing.md](../../release/amo-listing.md#screenshots):

| File | Shows |
|---|---|
| `dial-dusk.png` | The usual speed dial in the built-in Dusk theme over a photograph of mountains at dusk, one tile grown on hover |
| `dial-groups.png` | The light sites in groups of a 5×8 grid, with folders and empty cells between the groups |
| `settings-themes.png` | Settings › Themes, light on the left and dark on the right, Dusk in use |
| `settings-tiles.png`, `settings-page.png` | Settings › Tiles and Page of the Dusk dial |
| `settings-grid.png` | Settings › Grid of the grouped dial, dark, with grid lines on |
| `properties-icons.png` | Bookmark properties over the desktop icons, with an icon of the outline set chosen |

Website set (`screenshots/website/`):

| File | Shows |
|---|---|
| `dial-zones-anori.png`, `dial-zones-classic.png`, `dial-zones-dusk.png` | The zoned dial in Anori, Classic, and Dusk over a sunset picture |
| `dial-desktop-day.png` | Desktop icons on a daylight wallpaper, dark titles, light mode |
| `dial-categories-desktop.png` | The categories with folders as desktop icons |
| `dial-retro-pc.png`, `dial-retro-mono.png` | The desktop in the Retro PC theme with SerenityOS icons, and in the Retro Mono theme with Pixelarticons over a dotted pattern picture |
| `dial-classic.png`, `dial-picture.png` | The usual speed dial in Classic, and in Dusk over a sunset picture |
| `settings-themes.png`, `settings-themes-dark.png` | Settings › Themes, light and dark |
| `settings-tiles.png`, `settings-tiles-glass.png` | Settings › Tiles with the live preview, and in the Dusk theme over its sunset picture: glass tiles, with their blur, background opacity and shadow |
| `settings-page.png`, `settings-grid.png` | Settings › Page and Grid |
| `properties.png` | Bookmark properties, light |

Chrome Web Store set (`screenshots/chrome/`), made by `chrome-store.js`: `node screenshots/chrome-store.js`. It shows the same invented sites in the [Chrome build](../../chrome/README.md), in a real Chrome, without a window around the page, at the store's size (1280×800). Above the page each picture has a band with the logo and one line that says what it shows (`CAPTIONS` in the script): the store shows the pictures at half their size, where the page alone doesn't explain itself. `CHROME_BIN` names another Chromium than Playwright's. Like the icon picker's picture of the AMO set, the fifth one downloads the outline icon set, here as the extension itself does.

| File | Shows |
|---|---|
| `1-dial-dusk.png`, `3-dial-groups.png` | The dial in Dusk over the dusk photograph, and with the sites in groups |
| `2-dial-desktop.png` | The desktop with icons in fewer, larger cells (`LAYOUTS.desktopNear`), so the icons can be told apart at the store's size |
| `4-settings-themes.png` | Settings › Themes, light |
| `5-properties-icons.png` | Bookmark properties over the desktop, with an icon of the outline set chosen |
| `promo-small.png`, `promo-marquee.png` | The store's small promo tile, 440×280, and the wide one it shows if it features the extension, 1400×560: the logo, the name and what it is, the wide one with the Dusk dial beside them |

The website's build (`images.js` in the website folder) makes its WebP files from these PNGs, by file name.

## How it works

1. **Pictures.** Each invented site in [`sites.js`](sites.js) (the usual speed dial) and [`dark-sites.js`](dark-sites.js) (the zoned dials, mostly dark) is a complete HTML page. It is rendered at 1280×960 and captured as JPEG, the way Quick Dial NG captures a real page, so the tiles show real text and layout. The icons in [`icons.js`](icons.js) are captured as PNG with a transparent background, and the wallpapers the same way as the sites.
2. **A dial with sample data.** A temporary copy of `src/` is served over a local HTTP server and opened in frames of the test harness's `index.html`, below the drawn browser window ([`browser-frame.js`](browser-frame.js)). Each scene fills the Quick Dial bookmarks folder from a layout (`LAYOUTS` in the script): which sites, icons and folders, and in which row and column, with empty cells between groups. The tiles go in as original Quick Dial data (pictures inside the tile tree), so they take the normal migration path into storage, like a user's own data would.
3. **Scenes.** The script applies a theme (built in, or one of `OWN_THEMES`: a built-in one with some values changed; it reads the built-in themes from `src/js/themelist.js` through the unit tests' [`load.js`](../unit/load.js), so they are always the current ones) and a background picture through the background page, reloads the dial, opens Settings (in the window, as its own tab) and Properties, hovers tiles, opens a folder and saves each view. The pages get the real version number and English texts from `src/_locales/en`.

## Files

| File | Purpose |
|---|---|
| `make-screenshots.js` | The script: the temporary extension copy and server, picture rendering, `OWN_THEMES`, `LAYOUTS`, the sample dial and the scenes: `makeAmoSet()` for AMO, the others in `main()`, main set first. |
| `sites.js` | The invented sites of the usual speed dial (mail, news, video, code, weather, maps, shop, wiki, calendar, music, photos, recipes, hiking trails), each with its own colours and type, and the dusk picture behind the Dusk dial. `picture()` puts a photograph from `photos/` into a page. |
| `photos/` | The photographs the sites of `sites.js` show, and the dusk picture: from Wikimedia Commons, in the public domain or under CC0. [`photos/CREDITS.md`](photos/CREDITS.md) names each one's source and author. |
| `dark-sites.js` | The sites of the zoned dials, the kinds people keep on a large dial (mail, drive, translator, photos, video, music, passwords, cloud files, server and router panels, add-on hub, code host, private mail, AI chat), and the server dashboards of the "Servers" folder. Its `photo()` draws a pastel landscape that stands in for a photo. |
| `icons.js` | App-style icons drawn for the desktop scenes, and the night and day wallpapers. |
| `retro-icons.js` | The icons, folder pictures and dotted pattern of the retro scenes, from two open icon sets (see below), enlarged by whole pixels so they stay sharp. |
| `retro-icons/` | The SerenityOS icons the Retro PC scene uses, copied from its `Base/res/icons/32x32` folder, with their licence. |
| `browser-frame.js` | The browser window around the pages, light or dark, drawn after Firefox's current design: rounded tabs, and a rounded address field that fills the toolbar between the buttons, as it does once the flexible spaces beside it are removed in Customize Toolbar. |

No real brands, logos or people appear anywhere. Every site and modern icon is made up here, and so are the wallpapers of the desktop scenes. The photographs inside the sites of the usual speed dial, and the dusk picture behind it, are real: free ones from Wikimedia Commons, listed in [photos/CREDITS.md](photos/CREDITS.md). To add one, take a photograph that is in the public domain or under CC0, save it as a JPEG no larger than the box it fills (1920 pixels wide is enough for a whole page) and add its line to that list. The retro icons come from two open icon sets:

- **Retro PC:** icons from [SerenityOS](https://github.com/SerenityOS/serenity), © the SerenityOS developers, [BSD 2-Clause License](retro-icons/LICENSE). To add one, copy it from `Base/res/icons/32x32` of that repository into `retro-icons/` and name it in `RETRO_FILES`.
- **Retro Mono:** [Pixelarticons](https://pixelarticons.com) by Gerrit Halfmann, [MIT License](https://github.com/halfmage/pixelarticons/blob/master/LICENSE), installed with the test packages (`pixelarticons` in [../package.json](../package.json)); name an icon in `MONO_FILES`.

The main [README](../../README.md#credits) credits them too.

## Changing the screenshots

- **Another view:** add a few lines to `main()`. The helpers from `openDial()` apply a look (`look({ theme: 'plum', wallpaper, folder })`), save the user's own themes (`saveThemes(['desktopDay'])`), reload the dial with tabs beside it (`dial([TABS.mail])`), open Settings on a section (`openSettings('Tiles')`), hover a tile (`hover(dial, 'Photos')`) and save the window (`shot('name')`, or `shot('name', WEBSITE_OUT)`).
- **Another layout:** add it to `LAYOUTS`: rows, columns, tile shape and the cells. `site('mail', [row, column])` places a dark site, `iconTile('mail', [row, column])` its icon, `folder('Name', [row, column], [cells])` a folder; cells without a place fill the free cells in order.
- **Another site:** add it to `DARK_SITES` in `dark-sites.js` and, for the desktop scenes, its drawing and colours in `icons.js` under the same key. A site of the usual speed dial goes in `SITES` in `sites.js` and, by its title, in `LAYOUTS.speedDial`.
- **New UI text or controls** need nothing here: the pages come from `src/` at every run. A scene breaks only if an element it clicks (by id) is renamed.
