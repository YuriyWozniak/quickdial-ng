# Quick Dial NG for Chrome

What the Chrome version has of its own. Everything else is `src/`, the same code Firefox runs. It is in the [Chrome Web Store](https://chromewebstore.google.com/detail/knlaijehdgpikialdpmobcgonccgamep) since 0.12.1, and each release goes there too ([release/README.md](../release/README.md#the-chrome-web-store)).

## Build and install

```
node release/build-chrome.js <output folder> [--zip <file.zip>]
```

`--zip` also makes the package for the store (run `npm ci` in `release/` once before).

In Chrome (148 or later): `chrome://extensions`, turn on **Developer mode**, **Load unpacked**, choose the output folder. After a new build into the same folder, press the reload button on the extension's card. Keep the folder where it is: Chrome ties the settings and tile pictures to its path.

## What is where

| File | What it does |
|---|---|
| `manifest.json` | The keys that replace those of `src/manifest.json` (`null` takes one out); the version stays in `src/` |
| `texts.json` | The texts that speak of Firefox, reworded for Chrome in every language, and Chrome's own (`chrome...`) |
| `img/icon-*.png` | The logo, from `release/amo-icon.svg`: Chrome takes no SVG icons and has no pair for light and dark toolbars |
| `img/logo.svg` (in the build) | The same logo for the welcome, copied by `release/build-chrome.js` |
| `js/api.js` | The service worker's first script: `browser` as the background scripts know it from Firefox (events held until the settings are loaded, bookmark types, menu items with `onclick`) |
| `js/background.js` | What works differently in Chrome, as `app.Platform`: the offscreen document, the top bookmarks folders, tile pictures. The worker loads it in place of Firefox's `src/js/background/platform.js`, which has the same members, and the shared scripts call only those |
| `js/offscreen.js`, `html/offscreen.html` | The hidden page that draws pictures and reads web pages for the service worker, which has no page of its own. It closes after 30 seconds without work |
| `js/browserlinks.js` | On the dial: tiles that open `chrome://` pages |
| `js/welcome.js`, `css/welcome.css` | On the dial: a welcome with a few tips while it has no tiles. Closed, it is back on the next empty dial |
| `js/settingschrome.js` | On Settings: takes out what only Firefox can do, and adds the buttons of `js/startpages.js` |
| `js/startpages.js` | The buttons that open Chrome's settings for its start and its Home button |
| `store-listing.md`, `store-listing/` | The texts of the store page, in every language, and the answers its dashboard asks for |
| `../release/build-chrome.js` | Puts it all together |

## What differs from Firefox

- Refresh can't draw a page (`drawWindow` is Firefox's own). New tiles get the site's icon, Capture page takes a real picture, and Refresh then keeps that picture and updates the title.
- An extension can't set the start page or the home page. The dial opens in new tabs, and also at the start and with the Home button once the user chooses the new tab page for them in Chrome's settings.
- It doesn't show in incognito windows, and Chrome puts its own footer under it (right-click it to hide it).
- A backup over 64 MB can't be exported or imported: Chrome carries no larger message between the extension's parts. That is about a thousand tiles with large pictures.
- There is no Bookmarks Menu: the dial's folder is in Other bookmarks.
- A new tab doesn't start the service worker: the dial reads its settings, tiles and pictures from storage itself (`app.Stored` in `src/js/dial.js`), and asks the worker from the first change on. A private window in Firefox does the same.

## Test

```
cd test
npm ci
node chrome/smoke.js
```

It runs the build in Playwright's Chromium (`npx playwright install chromium`), or in the one `CHROME_BIN` names. Google Chrome itself doesn't load an extension from the command line; Chromium, Chrome for Testing and Microsoft Edge do. The CI runs it on pull requests that change the scripts, the pages or this folder, in the Chromium its machines have (the `chrome` job of [`ci.yml`](../.github/workflows/ci.yml)).
