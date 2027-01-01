# Quick Dial NG

[![CI](https://github.com/YuriyWozniak/quickdial-ng/actions/workflows/ci.yml/badge.svg?branch=develop)](https://github.com/YuriyWozniak/quickdial-ng/actions/workflows/ci.yml)
[![Get Quick Dial NG on Firefox Add-ons](https://img.shields.io/amo/v/quick-dial-ng?label=Firefox%20Add-ons&logo=firefox-browser)](https://addons.mozilla.org/firefox/addon/quick-dial-ng/)
[![Get Quick Dial NG in the Chrome Web Store](https://img.shields.io/chrome-web-store/v/knlaijehdgpikialdpmobcgonccgamep?label=Chrome%20Web%20Store&logo=googlechrome&logoColor=white)](https://chromewebstore.google.com/detail/knlaijehdgpikialdpmobcgonccgamep)

A speed dial for the new tab page in Firefox and Chrome. The tiles are ordinary bookmarks from one folder ("Quick Dial" by default), so there is no separate list of sites to look after.

Quick Dial NG is a fork of [Quick Dial](https://github.com/MatMoul/quickdial-webext) by MatMoul ([on addons.mozilla.org](https://addons.mozilla.org/firefox/addon/quick-dial/)). It works the same way. I forked it because the original made Firefox slow to start once the dial had many tiles, and then kept going: themes, site icons, a new Settings page.

**[Install from Firefox Add-ons](https://addons.mozilla.org/firefox/addon/quick-dial-ng/)** · **[Install from the Chrome Web Store](https://chromewebstore.google.com/detail/knlaijehdgpikialdpmobcgonccgamep)** · **[Website](https://qdng.srv.if.ua)** with the full feature list, a showcase and the changelog

![The dial as desktop icons on a wallpaper](screenshots/dial-desktop.png)

| | |
|---|---|
| ![A large grid with the sites grouped in its corners](screenshots/dial-zones.png) | ![Groups of sites with folders for the rest](screenshots/dial-categories.png) |
| A large grid, sites grouped in the corners | Categories, with folders for the rest |
| ![A folder opened, with the Back tile](screenshots/dial-folder.png) | ![The usual speed dial in the Anori theme](screenshots/dial-anori.png) |
| A folder opened | The usual speed dial, Anori theme |
| ![Settings, Themes section, light and dark](screenshots/settings.png) | ![Bookmark properties](screenshots/properties.png) |
| Settings follow Firefox's light or dark mode | Bookmark properties |

There are more in [screenshots/website](screenshots/website/). The sites in the pictures are made up; the photographs in them and the retro icons are free ones (see [Credits](#credits)).

## What you get

- **A grid you arrange yourself.** Tiles stay in the cells you put them in, gaps included, so you can group sites in the corners or leave room for a wallpaper. Bookmark folders are tiles too and open in place, each with rows and columns of its own if you like. Grid lines can mark the cells, always or only while you drag a tile.
- **A picture for every tile.** A screenshot of the page, the site's own icon, a letter tile, an icon from an icon set, or any image you drop in. Site icons are fetched from the site itself and never from a favicon service, so no other server learns what is on your dial.
- **Themes.** Seven are built in: Classic, Anori, Plum, Dusk, Desktop, Retro PC and Retro Mono. A theme changes colors and tile styles and leaves your wallpaper, grid and tiles alone. You can save your own look as a theme and share it as a `.json` file.
- **Settings in its own tab.** Every change shows in a live preview before you apply it. Ctrl+S applies, and the page follows Firefox's light or dark mode.
- **14 languages.** English, Chinese (Simplified), Croatian, French, German, Hebrew, Italian, Japanese, Polish, Portuguese (Brazil), Russian, Serbian, Spanish and Ukrainian. It follows Firefox's language unless you pick another one.
- **Backup and restore.** One JSON file holds tiles, pictures, settings and themes. The same import reads an export from the original Quick Dial.
- **Nothing leaves your browser.** No accounts, no statistics, no servers.

The [Features page](https://qdng.srv.if.ua/features/) describes each of these in full.

## What changed from Quick Dial 0.1.24

The original keeps every tile picture inside one storage record. Firefox reads all of it at every start, and half a second later the bookmark sync writes all of it back. These numbers are from one real profile with 73 tiles:

| | Quick Dial 0.1.24 | Quick Dial NG |
|---|---|---|
| Read from storage at startup | 21 MB | a few KB |
| Tile pictures on disk | 10.5 MB (PNG) | about 1.5 MB (WebP) |
| Start tab begins loading | 2.1 s after launch | 0.8 s after launch |

How it got there:

- **Each picture has its own storage key.** The startup record holds only settings and the tile tree. The new tab page asks only for the pictures on the page you are looking at.
- **Pictures are WebP** (quality 0.85), and uploads are scaled down to 1200 px on the longest side, 2560 px for the background. At tile size you can't see the difference.
- **Nothing is saved unless something changed.** Saves are batched, so a normal startup writes nothing at all.
- **Only the Quick Dial folder is watched.** The original re-synced and saved on any bookmark change anywhere in the browser.
- **Pictures don't pile up.** When a tile is deleted or its address changes, its picture is deleted too.
- **Home page instead of a timer.** The original replaced blank tabs with the dial a set time after Firefox started, which also caught blank tabs you opened on purpose. Quick Dial NG sets itself as the home page instead.
- **Fewer permissions.** The hidden "Capture here" feature is gone, and with it `webRequest` and `webRequestBlocking`.
- **Refresh no longer hangs.** Recent Firefox doesn't let extensions take the hidden screenshot that Refresh relied on. Instead of a spinner that never ends, the tile is left without a picture, and **Capture in a new tab** sets one. The page Refresh downloads is put in a sandboxed frame, so none of its scripts run inside the extension.

Each version's changes are on the [Releases](https://github.com/YuriyWozniak/quickdial-ng/releases) page and in the website's [changelog](https://qdng.srv.if.ua/changelog/).

## Install

### Firefox

Quick Dial NG needs Firefox 153 or later on the desktop (153 is the current Extended Support Release). Firefox for Android doesn't let extensions replace the new tab or home page, so it isn't offered there.

**From addons.mozilla.org (recommended):** open [Quick Dial NG on Firefox Add-ons](https://addons.mozilla.org/firefox/addon/quick-dial-ng/) and click **Add to Firefox**. Firefox keeps it up to date from there.

**From GitHub:** download the latest `.xpi` from [Releases](https://github.com/YuriyWozniak/quickdial-ng/releases/latest). It is signed by Mozilla and, from 0.4.1 on, is the same file as on addons.mozilla.org. In Firefox, open `about:addons`, click the gear icon and choose **Install Add-on From File**.

Old copies installed from GitHub (0.3.4 to 0.4.0) update themselves through [`updates.json`](updates.json) in this repository. Once they reach 0.4.1 they update from addons.mozilla.org like everyone else.

Firefox asks once whether to keep Quick Dial NG as the home page. To use another page, go to Firefox Settings › Home.

### Chrome

Quick Dial NG needs Chrome 148 or later on the desktop. Open [Quick Dial NG in the Chrome Web Store](https://chromewebstore.google.com/detail/knlaijehdgpikialdpmobcgonccgamep) and click **Add to Chrome**. Chrome keeps it up to date from there.

It is the same extension, and a backup made in Firefox opens in Chrome too. These things differ:

- The dial opens in new tabs. To see it when Chrome starts or behind the Home button too, choose the new tab page for them in Chrome's settings. The buttons under **Settings › Page** take you there.
- It doesn't show in incognito windows.
- **Refresh** updates a tile's title but can't draw the page. **Capture in a new tab** takes the picture.
- The dial's folder is in **Other bookmarks**, since Chrome has no Bookmarks Menu.

[chrome/README.md](chrome/README.md) has the rest.

## Moving from the original Quick Dial

Quick Dial NG has its own add-on ID, so it starts empty. The import brings everything over: tiles in their exact cells, folders, pictures, per-tile options, grid and style settings.

1. Install Quick Dial NG and keep the original enabled for now.
2. Right-click the Quick Dial NG page and choose **Import from Quick Dial…**. Settings opens on **Backup** and shows these steps:
   - Open `about:debugging#/runtime/this-firefox`, find the original **Quick Dial** and click **Inspect**.
   - Click **Copy export snippet** and paste it into the **Console** tab. Firefox may ask you to type `allow pasting` first. The snippet saves `quickdial-export.json` to Downloads:
     ```js
     (async()=>{const a=(await browser.runtime.getBackgroundPage()).app;const l=document.createElement('a');l.href=URL.createObjectURL(new Blob([JSON.stringify({version:4,settings:a.settings,node:a.node})],{type:'application/json'}));l.download='quickdial-export.json';document.body.appendChild(l);l.click();})()
     ```
   - Click **Import from file…** and choose `quickdial-export.json`.
3. Check your tiles, then disable the original Quick Dial.

Each imported tile is matched to a bookmark in the Quick Dial folder, first by bookmark ID and then by address (folders by name). A tile without a match gets a new bookmark, so the export also works in another Firefox profile or on another PC. Importing the same file twice creates nothing new.

## Permissions and privacy

Quick Dial NG collects no data and sends nothing anywhere. Everything stays in your browser profile: settings and pictures in the extension's storage, tiles in your bookmarks. When you remove it, the browser opens a goodbye page on the website, and the address says only which language to show. The details are in [PRIVACY.md](PRIVACY.md).

| Permission | Why |
|---|---|
| Bookmarks | Tiles are the bookmarks of one folder. Adding, editing or deleting a tile changes that bookmark. |
| Access your data for all websites | **Capture in a new tab** takes a screenshot of the site as you see it, signed in. **Refresh** downloads the page to read its title, and **Site icon** downloads the site's own icons. |
| Tabs | Opens the site in a background tab for the capture and closes it afterwards. Opens the dial or Settings from the toolbar button. |
| Menus | The right-click menu on the dial and on the toolbar button. |
| Storage | Settings, themes and tile pictures. |

Chrome's version asks for the same except **Tabs**, which it doesn't need. Two more, `offscreen` and `unlimitedStorage`, let it draw pictures in the background and keep as many as your dial has.

The only download that isn't from a site on your dial is an icon set, and only if you ask for one in a tile's Properties. It comes from this project's [GitHub releases](https://github.com/YuriyWozniak/quickdial-ng/releases), without cookies, and a file that doesn't match the fingerprint built into the extension is refused.

## Development

The extension is `src/`: a Manifest V2 WebExtension in plain scripts, with no build step and no libraries. To try a change, open `about:debugging#/runtime/this-firefox` in Firefox, click **Load Temporary Add-on** and choose `src/manifest.json`. The version for Chrome is the same code plus the few files in [`chrome/`](chrome/README.md), put together by `release/build-chrome.js`.

| Where | What |
|---|---|
| `src/js/background/` | The background page, one file per part, listed in [`app.js`](src/js/background/app.js) |
| `src/dial.html`, `src/js/dial.js`, `src/js/grid.js` | The dial. `grid.js` draws the tiles (`dialGrid`); `dial.js` gets them from the background page and handles the mouse, the keyboard and the tile commands (`dialPage`) |
| `src/js/welcome.js`, `src/css/welcome.css` | The welcome on an empty dial, loaded only then |
| `src/html/settings.html`, `src/js/settings*.js` | Settings: `settings.js` sets up the sections, `settingsform.js` reads and fills the form, `settingspreviews.js` draws the previews; the Themes and Backup sections have their own files |
| `src/html/properties.html`, `src/js/properties.js`, `src/js/iconpicker.js` | A tile's Properties and its icon picker |
| `src/js/common.js`, `src/js/ui.js` | Shared by the pages: message commands and the message client (`QDClient`), picture helpers, form and dialog helpers |
| `src/js/themes.js`, `src/js/tilelook.js`, `src/js/themelist.js` | The look of the dial: the style, its checks and theme files (every page, the background page too); a tile drawn and its click effect (the dial, Settings, Properties); the built-in themes and title fonts (Settings) |
| `src/css/` | `ui.css` (tokens, controls and dialogs, on every page), `page.css` (Settings and Properties), `settings.css`, `welcome.css` (an empty dial) |
| `src/_locales/<language>/messages.json` | The texts. [CODE_STYLE.md](CODE_STYLE.md) says how to add a language |

Checks and tests:

```sh
npm ci --include=dev    # the tools at the versions in package-lock.json
npm run check          # ESLint (with the project's own rules) and TypeScript's checker
npm run test:unit      # logic tests in plain Node, nothing else to install
npm run test:changed   # only the checks this branch's changes need, as the CI picks them

cd test
npm ci
npm test               # unit tests, then the pages in Chromium against a simulated Firefox API
npm test -- dial sync  # only some areas
npm run coverage       # which code the tests run
npm run screenshots    # remake screenshots/ from the current code
```

[test/README.md](test/README.md) explains the tests, [CODE_STYLE.md](CODE_STYLE.md) the formatting and naming, and [CONTRIBUTING.md](CONTRIBUTING.md) how to send a change. `node release/lint.js src --self-hosted` checks the package with `web-ext lint`.

A release is a version bump in `src/manifest.json` plus its notes in [release/amo-listing.md](release/amo-listing.md), sent as a pull request. After the merge, the **Release** workflow (started by hand on the Actions tab) tests and builds the package (`src/` without its comments) and, once approved, submits it to addons.mozilla.org. The version for Chrome goes to the Chrome Web Store in the same run, with an approval of its own. When Mozilla approves the add-on, the **Publish** workflow puts the same signed `.xpi` on GitHub Releases. [release/README.md](release/README.md) has the setup and the manual way.

## Feedback

Found a bug or have an idea? [Open an issue](https://github.com/YuriyWozniak/quickdial-ng/issues/new/choose). For security problems, see [SECURITY.md](SECURITY.md).

## License

[Mozilla Public License 2.0](LICENSE), the same as the original Quick Dial.

## Credits

- [Quick Dial](https://github.com/MatMoul/quickdial-webext) by MatMoul, which this is a fork of.
- [Anori](https://anori.app/), which inspired the Anori theme.
- The icon sets you can download for the icon picker (each file carries its license):
  - Outline: [Tabler Icons](https://tabler.io/icons) by Paweł Kuna, [MIT License](https://github.com/tabler/tabler-icons/blob/main/LICENSE).
  - Pixel: [Pixelarticons](https://pixelarticons.com) by Gerrit Halfmann, [MIT License](https://github.com/halfmage/pixelarticons/blob/master/LICENSE).
  - Retro color: icons from [SerenityOS](https://github.com/SerenityOS/serenity), © the SerenityOS developers, [BSD 2-Clause License](https://github.com/SerenityOS/serenity/blob/master/LICENSE).
- The retro screenshots use the SerenityOS icons ([license](test/screenshots/retro-icons/LICENSE)) and Pixelarticons. The photographs in the usual speed dial's sites, and the dusk picture behind it, come from Wikimedia Commons, in the public domain or under CC0 ([sources and authors](test/screenshots/photos/CREDITS.md)). Everything else in the screenshots (sites, icons, the other wallpapers) is made up by the screenshot maker.
