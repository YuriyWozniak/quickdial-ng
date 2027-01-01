# Tests

Three kinds of tests, plus performance benchmarks in [`bench/`](bench/README.md) and the README screenshot maker in [`screenshots/`](screenshots/README.md):

- **Unit tests** (`unit/`) check the logic on its own: theme rules and files, upgrades of stored data, the tile tree and its sync with the bookmarks, backup helpers, pictures. They load the extension's scripts from `src/js` into plain Node (`node:test`, no browser) and run in about two seconds. They need nothing installed.
- **Integration tests** (`integration/`) run the extension's real pages in Chromium (through Playwright) against a simulated Firefox WebExtension API, so they run anywhere Node.js runs, without Firefox. Each suite covers one area and starts from a fresh profile, so any of them can run alone.
- **The Firefox smoke test** (`firefox/smoke.js`) checks in real Firefox what the simulated API can't show. It installs `src/` as a temporary add-on through geckodriver in a fresh profile, with the display scaled to 150%, and checks that a new dial shows the welcome, that the dial shows a bookmarks folder's tiles, that a folder opens in the dial's page, that Capture page takes the whole page (the right edge too), that a folder under `/toolbar/` works as the dial's folder, that a backup imports again, and that removing the add-on opens the goodbye page. It also reports whether Firefox still lets extensions use `drawWindow`, which Refresh needs. It needs Firefox and [geckodriver](https://github.com/mozilla/geckodriver/releases) on the PATH (or `FIREFOX_BIN` and `GECKODRIVER` set to them), and no npm packages. `QDNG_HEADFUL=1` shows the window.

The tests of the release scripts are in `release/`: `strip.test.js` checks [`release/strip.js`](../release/strip.js), which removes the comments from the package. They need the release folder's packages (`npm ci` in `release/`), then `npm run test:release` from the repository root.

## Running them

The unit tests, from the repository root or this folder:

```
npm run test:unit
```

For the integration tests, once, in this folder:

```
npm ci
npx playwright install chromium
```

The second command downloads Playwright's own Chromium (about 150 MB, into a per-user cache). It can be skipped where Microsoft Edge or Google Chrome is installed: the tests then use one of those.

Then, in this folder:

| Command | Runs |
|---|---|
| `npm test` | the unit tests, then all integration suites |
| `npm test -- dial sync` | the unit tests, then only the `dial` and `sync` suites |
| `npm run test:integration` | all integration suites (`node run.js`) |
| `node run.js --list` | lists the suites |
| `node run.js --jobs 1` | one suite at a time (by default up to four run at once) |
| `npm run coverage` | all of it, then which lines of `src/js` ran, per file, with the functions that never ran |
| `npm run test:firefox` | the Firefox smoke test (`node firefox/smoke.js`), about a minute |
| `npm run test:chrome` | the smoke test of the Chrome version (`node chrome/smoke.js`), about a minute; see [`chrome/README.md`](../chrome/README.md) |
| `node run.js --uncovered uncovered.md` | the same, and the code no test ran, piece by piece with line numbers, in that file (CI shows it on the run's page) |

Each suite prints a `PASS`/`FAIL` line per check (a failure also shows what it got). A suite also fails on a script error in its pages (its last check, `no script errors`). `FAIL suite stopped: …` means a step could not go on, usually `timed out waiting for <what>`: the checks after it in that suite didn't run, and the other suites are unaffected. The run ends with `ALL PASS` (exit code 0) or `SOME FAILED` (exit code 1).

The unit tests print Node's test report; `node --test --test-reporter=spec "unit/*.test.js"` lists every test by name.

The suites test `src/` by default. With `QDNG_SRC` set to another copy of it, they test that one: the CI's `package-tests` job runs them all on the package without comments, made by `node ../release/strip.js ../src <empty folder>`. With `QDNG_BROWSER` set to `chrome` or `msedge`, they use only that installed browser; the CI does that with the Chrome its machines have, so it downloads no Chromium.

## Which checks a change needs

[`affected.js`](affected.js) picks the checks from the files a change touches, and the CI runs only those (its first job, "what changed"; a job not needed shows as skipped, which passes as a required check):

| Check | Needed when these change |
|---|---|
| lint and types | `src/`, any `.js`/`.mjs`/`.cjs`/`.css` file, the ESLint rules and configuration, `jsconfig.json`, `package.json` |
| unit tests | `src/`, `test/unit/`, `package.json` |
| integration tests | `src/`, `test/integration/`, `test/lib/`, `mock.js`, `index.html`, `run.js`, this folder's `package.json` |
| package (unsigned) | `src/`, the release scripts (`release/*.js`, `*.json`), `test/release/` |
| integration tests (package) | `release/strip.js` or its packages: the package check already compares every stripped file with its source |
| Firefox smoke test | `src/js/`, `src/html/`, `src/manifest.json`, `test/firefox/` |
| Chrome smoke test | `src/js/`, `src/html/`, `src/manifest.json`, `chrome/` (not its README and the store page's texts), `release/build-chrome.js`, `test/chrome/`, this folder's `package.json` |

Anything else (the READMEs, screenshots, `release/amo-listing.md`) needs none of them; the release-notes checks always run, in the "what changed" job. Checks of a few seconds share a machine rather than start one each: the unit tests run in the lint job. A change to `ci.yml` or `affected.js` runs everything, and so do a release and **Run workflow**. A merge into develop needs none when its code is the same as the pull request's, which has checked it; it differs when develop got other changes in the meantime, and then the merge gets the checks its changes need. The integration run measures coverage too (the code no test ran is on the run's page).

Locally, `npm run test:changed` at the top of the repository runs the checks this branch needs against `origin/develop`, uncommitted and new files included (`node test/affected.js` only names them). While working on one area, `node run.js <suite>` is enough; the CI runs the rest on the pull request.

## Integration suites

Each suite file starts with a comment that says what it covers, what it starts from, how its steps build on each other, and which other suite or unit test covers the rest. Its steps are grouped under `// ----- … -----` headings.

| Suite | Covers |
|---|---|
| `startup` | A fresh install; migration of the original Quick Dial's data (version 4, inline PNG screenshots) to separate WebP pictures; restarts that write nothing; obsolete settings (`startpageTimeout`, the toolbar switch before 0.5.0) dropped and saved once; a profile without the Quick Dial folder. |
| `sync` | Bookmark changes inside the Quick Dial folder are synced (rename, new address, delete, folder removed, created, moved in, out and within); changes elsewhere are ignored; pictures go with their tiles; gaps are kept and filled. |
| `backup` | Export and import into an empty profile; an original Quick Dial export from another profile (bookmarks matched or created, cell positions, settings defaults, obsolete fields); importing twice creates nothing; themes in backups; unsafe style values cleaned; the background picture inline in backups and under its own key in storage. |
| `themes` | Custom themes saved, cleaned and reloaded; in Settings › Themes, **Use** fills the form, **Apply** puts the theme on the dial (layout and background picture kept), the dial draws it, Classic brings the original look back; an icon theme offers site icons for new tiles, then **Apply to tiles** gives every tile the site's icon. |
| `settings-page` | Settings sections (`?tab=`) and their intro, **Apply**, **Discard changes**, **Ctrl+S**, the footer's count of changes not applied (rows stored beyond their limit don't count as a change), the grid preview, an edit reading the form and drawing the previews once, changes made elsewhere, numbers brought within their fields' limits, a save that fails, **Ctrl+S** while a save is under way (applied once it is answered, the edit kept), another bookmarks folder (asked about first, Cancel applies nothing); Tiles: **Tile** / **Title** rows, hover values marked when they are the normal ones; the background and folder pictures (stored as WebP, large ones made smaller, sent again only when they changed); Backup: export (a failure explained), import (asks first, wrong files explained, reported in the language of the backup too), the export snippet; Themes: save (built-in names refused, same name replaced after asking), export, import, delete, a change storage refuses (said, the theme stays); Grid: **New tiles get**, **Apply to tiles** asks first, and the grid lines (their settings off while none show, drawn in the preview, applied). |
| `language` | The Language list (Firefox's language first, then each language in its own name); a language applied: Settings built again in it on the same section, the menus and the dial follow it, it stays after the background page restarts; Hebrew right to left; back to Firefox's language. |
| `dial` | Tiles and their pictures, drawn at once when the background page has loaded; settings it shows already not built again (new ones are); the background colour painted before the background page is ready; folders (a new colour reaches a folder opened by its link) and the Back tile (a link to the folder above; opened alone it opens that folder, from the dial it goes back; its right-click menu is the dial's); a folder opened in the page that shows its tile (the browser's Back and Forward, the page of tiles it was opened from, a double click, a dialog left open, a folder that is gone); pages (Page Down, the mouse wheel: one page per gesture; a grid of one cell has no Back); drag and drop; grid lines (between the cells only or with the frame, taking no room, shown while dragging). |
| `dial-loading` | The dial when it can't draw at once: pictures that are in storage only (after a restart), late pictures, a spinner kept through a redraw (the tile still a bookmark tile); a dial that reaches the background page through messages alone (as in a private window); Page Up, Enter on a tile, a resized window, a grid with fewer pages; tiles that open in a new tab; drags that are refused. |
| `welcome` | The welcome on an empty dial: its tips and buttons, gone with the first tile and back when the last one is deleted, closed for one page only; none on a dial with tiles or in an empty folder, where its files aren't loaded either; Hebrew, and the tip about "Add to Quick Dial NG" left out while that item is off. |
| `dial-edit` | The dial's context menu commands: new bookmark (address checked) and folder, delete, refresh, capture, use site icon (the spinner on a bookmark or folder tile that keeps its kind), properties; dialogs by keyboard. |
| `properties` | The Properties popup: title (shown on the tile drawn beside the form), address (required), locks, fit, the folder a tile is in, a picture from a file, by drop or paste, Revert, a folder's "Use default"; the picture's source (Page, Site icon with the site's icons and a letter tile, Icon, File); the icon picker with test sets (nothing downloaded until Download, a refused file, a file gone (asks to update Quick Dial NG), the search, an outline and a retro icon, Remove leaving the tile's icon); a folder's sources; OK, Apply, Cancel, Enter and Escape. |
| `ui-keyboard` | The shared UI helpers by keyboard: Settings' sections by arrow keys, Home and End; a picture's **Choose** by Enter and Space; a dialog keeps the focus inside, a click beside it cancels, a confirmation starts on Cancel; the popup's frame: one at a time, Escape, no context menu behind it. |
| `toolbar-menus` | The toolbar button (Settings, the dial in a new tab or this tab); bringing an open Settings tab forward; every context menu item, and which of them a web page's tile, a folder and a browser page's tile get; "Add to Quick Dial" turned off. |
| `messages` | Every message the pages send to the background page: settings, tiles (read, update, swap, create, delete, refresh, use site icon, apply a kind of picture to all), pictures, a site's icons, backups, themes, another root folder (the icon picker's messages, and the folders a tile is in, are in `properties`). |
| `siteinfos` | Refresh draws the downloaded page in a sandboxed frame (its scripts never run; other addresses aren't downloaded; a page that isn't UTF-8 keeps its title; an error page (404) drawn as the site shows it; a page larger than the limit isn't drawn, and stops downloading at the limit when its size isn't announced); Capture page in a background tab (title, picture, locked title or picture kept, folders, failures, a tile already loading). |
| `siteicons` | A site's icons: from its page's links (with `<base>`), its manifest (not one-colour icons) and `/favicon.ico`, largest first, SVG before all; the title of a page that isn't UTF-8; what isn't an icon; icons and pages larger than their limits (not read; stopped at the limit when their size isn't announced); icons drawn centred on tile pictures, small ones by whole pixels; letter tiles; Use site icon and Refresh on a tile. |

## Unit tests

Each file starts with a comment on what it tests and how; every test's name says what it checks.

| File | Tests | Covers |
|---|---|---|
| `themes.test.js` | `js/themes.js`, `themelist.js`, `tilelook.js` | Which page loads which (the background page builds no built-in theme), the built-in themes' names known where their list isn't loaded; the style rules: numbers kept in range and rounded, colours, fonts and gradients checked (no `url()`, nothing that ends a CSS declaration); extract / apply / complete; theme files (round trip, what's wrong with a file); the custom theme list; file names; CSS helpers. |
| `settings.test.js` | `js/background/settings.js`, `store.js` | Defaults; the toolbar setting before and after 0.5.0; upgrades of the original Quick Dial's data (versions 3 and 4), which change the data only; one list of steps that bring older settings up to date (`migrate`); the first start of a new profile; obsolete settings (the Quick Dial 1.x title too) saved once, then nothing written; what new tiles get filled in for older data, and the style settings added later; values stored beyond their limits brought within them and stored once, numbers stored as text too; picture settings that are no picture of ours (an address on another server, text that would break the CSS) replaced by the default; batched saving without transient fields; reads and writes that fail (tried again; stored data never replaced by the defaults); pictures picked in Settings under their own keys (written only when changed, kept when the Settings page sends them as unchanged, moved out of older settings once, a missing one replaced by the default); the custom theme list (one storage refuses: rejected, the list in use stays). |
| `tiles.test.js` | `js/background/tiles.js`, `bookmarks.js` | A burst of bookmark events tells the pages once; sync with the bookmarks folder (order, gaps kept and filled, the end trimmed, also after a gap, pictures dropped, a sync asked for during a sync, bookmarks that can't be read, a missing or absolute root folder, a bookmark named like the root folder); finding nodes (folders only, not a bookmark of the same name); swapping cells; new bookmarks and folders; deleting. |
| `tilepictures.test.js` | `js/background/tilepictures.js` | Refresh and Capture page one at a time per tile; Apply to tiles a few tiles at a time; a tile deleted meanwhile leaves no picture behind; a new address in Properties refreshed before its bookmark is updated; where a tile's picture comes from (site icon, letter tile, the user's own, a screenshot) and what Refresh, Capture page and Use site icon do with each; changes from Properties that leave the picture out keep it; the picture new tiles get (a screenshot, the site's icon or a letter tile, the icon or a screenshot) and Apply to tiles (every folder; the user's own and kept pictures left alone); an icon from the icon picker kept by Refresh and left by Apply to tiles; Apply to tiles tells the pages a few times a second, not after each tile; only the best icon drawn for a tile; the bookmark changed only for a new title; a picture storage refuses (the tile keeps the one it had, or gets none, and is saved so). |
| `background.test.js` | `js/common.js`, `js/background/backup.js`, `images.js`, `bookmarks.js`, `messages.js`, `download.js`, `siteicons.js` | Unique command numbers; a message handler for every command, and a folder or tile gone meanwhile; picture modes and CSS values; values by path (nothing through `__proto__`); tile pictures in the tile shape; the pages' message client (fields sent, failures, listening, the icon picker's messages); backup copies and default merging; linking imported tiles to bookmarks (by id, address, folder name, or new); an import whose save fails (the data in use stays, old pictures removed only after the new data is stored), and its style values checked; picture values, storage and cache (a picture storage refuses is not the tile's); a backup's pictures stored a few at a time; work done a few at a time; the dial's folder from a path (top folders by fixed name or by the title Firefox gives them, a backup keeps the fixed name), found one level at a time and then read alone until a change outside it; which bookmark events count; every site icon drawn for Properties, only the best for a tile; our own changes unheard, also when they overlap, and heard again after them; a downloaded page read in the encoding it names. |
| `iconsets.test.js` | `js/background/iconsets.js` | The icon picker's sets: listed from `iconsets.json`, nothing downloaded by itself; a download kept only when its size and fingerprint match, without cookies, once when asked twice; a wrong file, an HTTP error or an unknown set refused with nothing kept; a file gone (404, 410) marked so, other failures not; a set from an older `iconsets.json` kept as old until updated; Remove; `iconsets.json` read again after a failure. |
| `language.test.js` | `js/common.js`, `js/background/language.js` | `LANGUAGES` lists every folder of `_locales`; texts, plural forms, language tag and direction in the chosen language, Firefox's otherwise (also for an unknown language or a damaged copy); the chosen language read once and kept in localStorage for the pages, removed for Firefox's; a file that can't be read; the last of two quick changes wins; the copy kept after a failed load. |
| `pages.test.js` | `*.html`, `html/*.html` | Element ids are unique on their page, also ignoring case (Settings and Properties reach their elements as globals by id). |
| `chrome-api.test.js` | `chrome/js/api.js` | The menus in Chrome: the click that starts the stopped worker does its work, whichever item it was on; the items of a submenu show in the same places as their parent; the addresses an item shows for are written as Chrome's. |
| `chrome-tilecopies.test.js` | `chrome/js/background.js` | Chrome's tile-sized copies of the pictures: gone before a picture changes or goes; a copy of a picture that changed meanwhile dropped; one asked for again while it is made not made twice; no copy of an animated picture, nor of one shown in its own size. |
| `chrome-build.test.js` | `release/build-chrome.js`, `chrome/` | The trial build for Chrome is Manifest V3 with the version of `src/`, runs every background script of Firefox but its `app.Platform`, has its own with the same members, and names only files it has; its texts speak of Chrome in every language, with the same markup and a description that fits the store; it refuses a folder with something else in it. |
| `chrome-store.test.js` | `release/chrome-store.js` | Against a pretend Chrome Web Store: a package is uploaded, then sent to review; a version already there isn't sent twice, and nothing goes to review while an earlier version waits there, or when the upload failed or holds another version. |
| `locales.test.js` | `_locales/*/messages.json` | Every text the pages and scripts name (`data-i18n*`, `__MSG_*__`, `text()`, `countText()`, theme name and description keys, errors that carry a key) is in English, and every English text is used; every language has every English text with the same `$1`..`$9` and `<b>`/`<code>`/`<br>`, and every plural form its language needs; an entry holds its message only; the bookmarks folder hint names every top folder of `Bookmarks.TOP_FOLDERS` (`/toolbar/`...) untranslated, in every language. |

`unit/load.js` loads scripts from `src/js` into a sandbox, the way a page shares its globals, with a small fake of the API: storage in memory and a bookmark tree, plus a log of the calls that change something. `unit/tiles.js` is what the tile tree's tests share: a background page on a fake "Quick Dial" folder, and its cells by bookmark id.

## Test data

Most integration suites start from `freshProfile` (`lib/fixtures.js`): the background page started on these bookmarks.

```
Bookmarks Menu
├─ Quick Dial (qd)       the dial's folder
│  ├─ Site 1 … Site 6    b1 … b6, https://site1.example/ …
│  └─ Folder (f1)
│     └─ Site 7          b7
└─ Other (other)         not the dial's: changes here must be ignored
```

So the dial starts with 7 tiles: b1–b6, then the folder. Checks name tiles by these bookmark ids (`'-'` is an empty cell). Some suites add pictures to every tile first (`makeVersion4`, data as the original Quick Dial stored it).

No test reaches the internet: an address other than the test server gets a stub page titled with its host, so a tile that fetches its site (Refresh) is named `site1.example` and so on. `sitePage()` serves a local page where the page's content matters, `cyrillicPage()` one in windows-1251, `largePage()` and `padded()` large files for the download limits. Asked for with `?unsized`, the test server sends a file without its size (no `Content-Length`), in pieces, as a server streaming a large answer does; `testPage.waitForSent(address)` tells how much it sent and whether the browser stopped the download. Chromium can't draw a page into a picture the way Firefox's `drawWindow` does; suites that need tile pictures from pages use `stubDrawWindow`.

## Files

| File | Purpose |
|---|---|
| `run.js` | Runs the integration suites: copies `src/` to a temporary folder, serves it over a local HTTP server, starts the browser, and gives each suite a fresh page. |
| `affected.js` | Which checks a change needs, from the files it touches (the CI's first job, and `npm run test:changed`). |
| `integration/*.js` | One suite per area: `module.exports = { title, run(testPage) }`. |
| `lib/harness.js` | What suites use through `testPage` (each method is described there): `check`, `same`, `log`; `inHost` (run code in the host page), `waitFor` (wait for a condition there); `loadBg`, `idle`, `loadDial`, `loadSettings`, `settled`; `frame`, `inFrame`, `inDial`, `dial` (a page's frame); `answer` (a dialog), `download`, `waitForSent` (what the test server sent). Also used by the screenshot maker. |
| `lib/fixtures.js` | Shared test data and stand-ins: the bookmarks, original Quick Dial data, pictures, settings changes, a recording tabs API, a stand-in for Firefox's `drawWindow`, local web pages and large files. |
| `lib/coverage.js` | Coverage for `--coverage` (V8's, from the browser and from Node). |
| `mock.js` | The simulated Firefox API (`storage.local`, `bookmarks`, `runtime` messaging, `tabs`, `contextMenus`, …) shared by every frame. State lives in the host page as `mockState`: storage, the bookmark tree, listeners, logs of storage writes and removals, and the menu items. It mirrors Firefox where it matters: e.g. a new folder comes without `children`, a missing bookmark id rejects, and the top folders have the titles Firefox gives them, with nothing to be made beside them. |
| `index.html` | The host page: loads `mock.js` and provides `loadFrame()` (opens an extension page in a frame; replacing a frame removes its listeners, which simulates a restart), `backgroundPage()`, `frameWindow()`, `dialFolderBookmarks()`, `fireEvent()` and `waitForBackgroundIdle()`. |
| `unit/*.test.js` | The unit tests; `unit/load.js` loads scripts from `src/js` into a sandbox with a minimal fake of the API. |
| `release/*.test.js` | The tests of the release scripts (`release/strip.js`); they need `npm ci` in `release/`. |

## Writing tests

Logic that needs no page belongs in a unit test; what needs the pages, their events or the browser goes in the integration suite for its area. A new area gets a new file in `integration/`; `run.js` finds it by itself. Start from this:

```js
// <What it covers> (<source files>): <one or two lines>.
//
// Starts from: <freshProfile, or what else, and the stand-ins used>.
// The steps build on each other: <what each step leaves for the next one>.
// Related: <the suites or unit tests that cover the rest>.
'use strict';
const { freshProfile } = require('../lib/fixtures');

module.exports = {
	title: '<shown in the report and by --list>',
	async run(testPage) {
		await freshProfile(testPage);

		// ----- <a group of steps> -----
		await testPage.inHost(() => backgroundPage().browser.bookmarks.update('b1', { title: 'Renamed' }));
		await testPage.idle();
		const storedTitle = await testPage.inHost(() => mockState.storage.node.children[0].title);
		testPage.check('a renamed bookmark renames its tile', storedTitle === 'Renamed', storedTitle);
	}
};
```

- Name a check by what should be true, as a statement ("a renamed bookmark renames its tile"); pass what you got as the third argument, so a failure shows it.
- Give each result its own name after what it holds (`storedTitle`, `openedTabs`), not one short variable reused for every check: the lint rule `qdng/descriptive-names` ([eslint-rules](../eslint-rules/descriptive-names.mjs)) refuses names of one or two letters, except loop indexes, `e` and the parameters of one-line arrow functions. Name fixed values too: command numbers, picture modes and effects as small lookup objects (`MenuCommand.refresh`), sizes and times as constants.
- Code passed to `testPage.inHost`, `testPage.waitFor` and `testPage.inDial` runs in the browser, not in Node: it can't use the suite's variables; pass what it needs as the argument.
- Wait for what you expect, not for a fixed time: `await testPage.idle()` after a change in the background page, `await testPage.waitFor('what', () => condition)` for anything else. A fixed pause is only right where the check is that something does *not* happen within a time.
- When a step changes what later steps see, say so in the file's comment.
- Run `npm run check` at the top of the repository: ESLint checks the test code too.
