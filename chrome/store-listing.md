# Chrome Web Store listing

What the store's page says and what its dashboard asks, kept here like the [AMO texts](../release/amo-listing.md). The page: [Quick Dial NG](https://chromewebstore.google.com/detail/knlaijehdgpikialdpmobcgonccgamep). Change these texts together with the AMO ones: the paragraphs are the same, apart from what works differently in Chrome.

## The page

| Field | Value |
|---|---|
| Name | The store takes it from the package: `name` in [`manifest.json`](manifest.json), the same in every language and the same as on AMO. "Speed Dial" is there for the store's search; the extension's own pages and menus say Quick Dial NG |
| Summary | Also from the package: `extensionDescription` of [`texts.json`](texts.json) (at most 132 characters). It is the line under the name in the store's search results |
| Description | [`store-listing/`](store-listing/), one file per language, named as the package's `_locales`. Plain text: the store shows no Markdown |
| Category | Functionality & UI |
| Store icon | [`img/icon-128.png`](img/icon-128.png): the logo at 96×96 with the 16 pixels of space the store asks for |
| Screenshots | The five numbered pictures of [`screenshots/chrome/`](../screenshots/chrome/) in the order of their names, 1280×800, the same in every language. Each has a caption in English above the page |
| Small promo tile | [`promo-small.png`](../screenshots/chrome/promo-small.png), 440×280 |
| Marquee promo tile | [`promo-marquee.png`](../screenshots/chrome/promo-marquee.png), 1400×560. The store uses it only if it features the extension |
| Homepage | `https://qdng.srv.if.ua` |
| Support | `https://github.com/YuriyWozniak/quickdial-ng/issues` |
| Mature content | No |

## Privacy tab

**Single purpose**

```
Replaces the new tab page with a speed dial: a grid of tiles made from one folder of the user's bookmarks.
```

**Permission justifications**

| Permission | Justification |
|---|---|
| `storage` | Keeps the settings, themes and tile pictures on the user's computer. |
| `unlimitedStorage` | Every tile can have a picture, and the user can set a wallpaper. A large dial needs more than the default 10 MB. |
| `bookmarks` | The tiles are the bookmarks of one folder. The extension reads that folder to draw the dial, and adds, edits, moves or deletes a bookmark when the user does that to its tile. |
| `contextMenus` | The right-click menus on the dial and on the toolbar button, and "Add to Quick Dial" on web pages. |
| `offscreen` | A service worker has no page. The offscreen document draws the tile pictures on a canvas, reads the icon links in a site's HTML with DOMParser, and keeps the chosen language in localStorage for the extension's pages. |
| Host access, `<all_urls>` | A tile can be any site the user bookmarks, so the sites aren't known in advance. For the sites on the dial only, and when the user adds a tile, refreshes it or picks a picture, the extension downloads the page's title and icon, or opens the site in a tab and takes a screenshot of it for the tile. No scripts are put into web pages. |

**Remote code:** No, I am not using remote code. (The icon sets of the icon picker are pictures in JSON files, from this project's GitHub releases. Each is checked against the hash in the package.)

**Data usage:** nothing is collected, so no box is ticked. The three certifications below the boxes are all true.

**Privacy policy:** `https://github.com/YuriyWozniak/quickdial-ng/blob/develop/PRIVACY.md`

## Distribution

Free, public, all regions.

## A new version

The Release workflow sends the package ([release/README.md](../release/README.md#the-chrome-web-store)). What changes in this file, the descriptions or the pictures goes into the [dashboard](https://chrome.google.com/webstore/devconsole) by hand.

To send a package by hand instead: `node release/build-chrome.js <output folder> --zip <file.zip>`, test it with `node chrome/smoke.js` in `test/`, and upload the zip in the dashboard. The version is the one in `src/manifest.json`; the store takes each number only once.
