# addons.mozilla.org listing

The texts of Quick Dial NG's page on addons.mozilla.org (AMO), kept here so the listing and the GitHub documentation stay the same. When a feature changes, update this file together with the [README](../README.md), then bring the AMO page up to date with [`amo.js`](amo.js): `node release/amo.js info` shows what differs, `listing` updates the name, summary, description and tags, `captions` the screenshots' captions, `previews <png>...` replaces screenshots (each in the place of the one with the same caption), `previews-set` makes them exactly the table below, in its order (for a new set), and `icon` replaces the icon. The release notes reach AMO with each version through the Release workflow.

This file is the English text. The summary, the description and the captions are translated in [`amo-listing/`](amo-listing/), one file per language, named by the language's code on AMO; AMO shows the English text in a language that has none. They are written the way somebody would describe their own add-on in that language, not sentence by sentence after the English: each paragraph says the same, in its own words. Change them together with the English: `node release/amo.js check` (the CI runs it too) compares the paragraphs, lists, links and captions, though not what they say. Names of buttons, menus and themes are the ones in `src/_locales`. The release notes are in English only.

The description uses AMO's limited Markdown: `**bold**`, `_italic_`, `[links](https://…)`, `` `code` ``, `>` quotes and `-`/`1.` lists. HTML tags and `#` headings are not supported (AMO shows HTML as plain text), so section titles are bold lines. Keep a blank line between paragraphs and before each list.

## Name

The name on AMO only, the same in every language (at most 50 characters). In Firefox and everywhere else the extension is Quick Dial NG, as in its manifest. "Speed Dial" is there for AMO's search, where most speed dials have the words in their name.

```
Quick Dial NG – Speed Dial
```

## Summary

At most 250 characters (now 222).

```
Speed dial for your new tab page, made from your own bookmarks. Put screenshots, site icons or your own pictures on the tiles, sort them into folders, pick a theme and a wallpaper. No account, no ads, nothing is collected.
```

## Description

```markdown
Open a new tab and your favourite sites are right there, on tiles you arrange the way you like. Every tile is an ordinary Firefox bookmark, so there is no separate list of sites to look after.

**What you get**

- A grid with as many rows and columns as you want, and empty cells wherever you want a gap
- A picture on every tile, a screenshot of the site the way you see it (signed in and all), its icon, or any picture of your own
- Three open icon sets, downloaded only if you ask
- Folders on the dial, each with rows and columns of its own if you like
- Seven themes, and your own wallpaper behind the tiles
- Light and dark mode, the same as Firefox
- Your whole setup in one file, for a backup or another computer

**How it works**

There is one bookmarks folder called "Quick Dial". Whatever you put in it shows up as a tile. A subfolder becomes a folder tile. These are ordinary bookmarks, so Firefox Sync takes them to your other computers by itself (only the pictures stay where they were made). And yes, you can add, edit, drag and delete tiles right on the page, no need to open the bookmarks manager.

**Looks**

Almost everything can be changed. Rows and columns, tile shape, margins, titles, the background. Grid lines too, if you want to see the cells, all the time or just while you drag a tile. If that sounds like work, pick a theme and be done. Classic looks like the original Quick Dial. Anori and Dusk have glass tiles. Plum is for a big grid with sites in groups. Desktop, Retro PC and Retro Mono make the dial look like a computer desktop with icons. Made a look you like? Save it as your own theme, or export it to a .json file and give it to somebody.

**What it doesn't do**

No account. No cloud. No ads, no favicon services. Nothing is collected and nothing is sent anywhere, your settings and pictures stay in your Firefox profile. If you need them on another PC, "Export backup" puts everything in one file. Coming from Quick Dial? Right-click the page, choose "Import from Quick Dial…", and your tiles arrive as they were.

**Why I made it**

Before this I used [Quick Dial](https://addons.mozilla.org/firefox/addon/quick-dial/) by MatMoul, and I liked it. Then my dial grew and Firefox began to start slower. That was enough to fork it and redo how the pictures are stored. On my own profile 10.5 MB of pictures went down to about 1.5 MB, and Firefox starts faster. I should have stopped there. I didn't, so now there are themes, site icons and a dial that can pretend to be a computer desktop.

**One thing to know**

Quick Dial NG also makes itself the home page, so you see the dial when Firefox starts. Firefox will ask you once if that's okay. Changed your mind later? Firefox Settings › Home.

**Permissions**

It asks for a few, and here is what each one is for.

- Bookmarks. The tiles are bookmarks.
- Access to all websites. Needed to take a site's picture, read its title and fetch its icon. Icon sets come from this project's GitHub releases, and only when you download one.
- Tabs. A capture opens the site in a background tab and closes it afterwards. The toolbar button also opens the dial or Settings.
- Menus. The right-click menus on the dial and on the toolbar button.
- Storage. Settings, themes and pictures have to live somewhere.

Works in Firefox 153 or later, on the desktop only. It speaks 14 languages, Ukrainian, Croatian, German and Polish among them, and follows Firefox's language unless you pick another in Settings.

I make this alone. It's open source (MPL 2.0). If something is broken or missing, tell me on [GitHub](https://github.com/YuriyWozniak/quickdial-ng/issues). I read everything. And if you like it, a short review here helps other people find it.
```

## Categories and details

| Field | Value |
|---|---|
| Categories | Tabs, Bookmarks |
| Tags | dark mode, privacy |
| Homepage | `https://qdng.srv.if.ua`, set in English only: the other languages show the same |
| Support site | `https://github.com/YuriyWozniak/quickdial-ng/issues` |
| Support email | Set on AMO |
| License | Mozilla Public License 2.0 |
| Privacy policy | None needed: nothing is collected. |
| Compatibility | Firefox (desktop) only; untick Firefox for Android. |
| Add-on icon | [`amo-icon.png`](amo-icon.png) (128×128; AMO doesn't use the SVG icon from the manifest). Remake it after changing `src/img/icon.svg`: `node ../release/make-amo-icon.js` in `test/`. |

## Screenshots

These pictures, in this order (the first one is the main picture of the listing). Most are made for AMO, in [`screenshots/amo/`](../screenshots/amo/): a smaller window, so that the texts of the Settings page are larger. The others also belong to the README or the website. When a screenshot is added or renamed, add its caption here.

| # | File | Caption |
|---|---|---|
| 1 | [`dial-dusk.png`](../screenshots/amo/dial-dusk.png) | Your favourite sites on every new tab, here in the built-in Dusk theme with a wallpaper. |
| 2 | [`dial-desktop.png`](../screenshots/dial-desktop.png) | Your dial as a desktop: icons with their names on your wallpaper, in columns at the edges, with folders. |
| 3 | [`settings-themes.png`](../screenshots/amo/settings-themes.png) | Settings › Themes: preview a theme, apply it, or save, export and import your own. Settings follow Firefox's light or dark mode. |
| 4 | [`settings-tiles.png`](../screenshots/amo/settings-tiles.png) | Settings › Tiles: borders, corners, glass blur, shadow and hover effects, with a live preview. |
| 5 | [`dial-groups.png`](../screenshots/amo/dial-groups.png) | Leave cells empty to keep your sites in groups, with folders for the rest. |
| 6 | [`settings-grid.png`](../screenshots/amo/settings-grid.png) | Settings › Grid: rows and columns, tile shape, page margin, and lines between the cells. |
| 7 | [`properties-icons.png`](../screenshots/amo/properties-icons.png) | Bookmark properties: the tile as the dial shows it, with its picture from the page, the site's icon, an icon set or your own image. |
| 8 | [`settings-page.png`](../screenshots/amo/settings-page.png) | Settings › Page: your background picture, the accent colour and the language. |
| 9 | [`dial-retro-pc.png`](../screenshots/website/dial-retro-pc.png) | The built-in Retro PC theme: a late-1990s computer desktop in your new tab. |

## Release notes

The "Release notes" field of each version on AMO; the same text goes to the GitHub release (`--notes`). Newest first.

### Next version

```
- When you remove Quick Dial NG, Firefox opens a goodbye page on its website in a new tab. Its address says only which language to show, nothing about you or your tiles.
- In Hebrew, folder paths such as /toolbar/Quick Dial in Settings keep their slashes in place, and so do English titles with a question mark or brackets in Properties.
- In Hebrew, the dialogs on the dial (New bookmark, New folder, Delete) are laid out right to left.
- After you import a backup in another language than the one in use, Settings says what was imported, as it does for other backups. An export that fails says why.
```

### 0.13.0

```
- The default folder picture has a new look: a green, square folder with the four squares of the Quick Dial NG logo. Folders with a picture of their own keep it.
- The right-click menu of a tile is one list in sections, with no menus inside it: Refresh, Capture in a new tab and Use site icon, then Properties and Delete. New bookmark and New folder are in the menu of an empty cell.
- Only what a tile can do is in its menu: a folder has no Refresh and no Use site icon, and Back has no Properties and no Delete. To give a folder the default picture back, choose Use default in its Properties.
- An empty dial shows a welcome with the first steps: add a bookmark, or bring your tiles back from a backup file, and four short tips. Close it to have the page free; it goes with the first tile.
- The Settings page grows with a wide window, so its text and buttons are up to a quarter larger on a big screen. In a window 1280 pixels wide or less it has the size it had.
- Folders open faster: the tiles change in the page you are on, and no new page loads. Back and Forward work as before, and going back returns to the page of tiles you came from.
```

### 0.12.3

```
- Site icons, letter tiles and icons from the icon picker keep their shape: a round icon is round in every theme, and a wide or tall logo isn't squeezed into a square. A tile with a Fit of its own shows them as before.
- Your own pictures keep their shape too: they fill the tile, and what doesn't fit is cut off at the edges, where they were stretched before. Choose Stretch as the Fit in Properties to have a tile as it was.
- In Firefox, a site icon in the SVG format no longer comes out half as wide. Refresh a tile to get its icon again.
- A tile whose address was typed without the slash at the end ("https://example.com") keeps its own picture and "Keep this picture".
- The spinner of a tile that is loading has its normal size on a tile with a Fit of its own too.
```

### 0.12.2

```
- A tile moved into another folder of the dial in Firefox's bookmarks keeps its picture and its settings.
- Ukrainian: the note at the top of the Page settings says «фон» as well.
- A theme file or a backup can't make the dial load a picture from another server, and a font name in a theme can't break the tiles' titles.
- Use site icon sends your cookies only to the site itself, not to another site its page takes an icon from.
- A tile added or deleted on the dial at the moment the bookmarks change elsewhere (Firefox Sync, the Library) stays added or deleted.
- Properties saves only what you changed there, so a title or picture that Refresh brought while the window was open is kept.
- After Capture page you are back on the tab you were on, not on the tab next to the captured one.
- A profile whose stored tiles are damaged opens the dial again: the tiles come back from the bookmarks folder.
```

### 0.12.1

```
- Everyday words in Ukrainian, Russian and Polish. In Ukrainian a folder is «папка» and not «тека», a click is «клік» and not «клацання», a background is «фон» and not «тло», and the pointer is «курсор». In Russian a click is «клик» and not «щелчок». Russian and Polish also call the pointer a cursor.
```

### 0.12.0

```
- A folder can have a grid of its own: right-click it, choose Properties, turn on Own grid and set its rows and columns. A folder with a few tiles can show them large, and one with many can fit them on one page. Other folders and the first page keep the rows and columns from Settings › Grid.
- More natural wording in every language: hints and messages in Settings and Properties were reworded the way a native speaker would put them, and a few labels were corrected. Ukrainian calls the dial «візуальні закладки» instead of «швидкий набір», which read like dialling a phone number.
- A new tab shows its tiles a little sooner: the pictures now appear together with the titles, not a frame later.
```

### 0.11.0

```
- Chinese (Simplified) and Japanese: every text is translated, and 简体中文 and 日本語 are in Settings › Page › Language. The other languages were reviewed again: Serbian names a browser tab as Firefox does (језичак), Ukrainian, Russian and Polish use one word for the mouse pointer, and Discard changes no longer reads like Cancel in Ukrainian and Italian.
- Needs Firefox 153 or later, the current Extended Support Release (ESR 140 reached its end of life in September). In an older Firefox, 0.10.1 stays installed. The add-on's home page in Firefox's Add-ons Manager is now the website, qdng.srv.if.ua.
- In a Firefox whose language has no translation here, the pages are marked as the English they show, and laid out left to right: Firefox in Arabic or Persian showed the English texts right to left.
- Keyboard: a tile reached with the Tab key shows that it is selected, with its hover look and a ring in the theme's accent colour. Before, nothing showed which tile Enter would open.
- Windows contrast themes: in Settings and Properties a focused field shows its focus, and the selected section, the chosen option and a switch that is on stand out in the theme's selection colour. The previews keep their own colours.
- Accent colours: a pale one (yellow, light green) stays readable in Settings and Properties, since text and focus rings in the accent take a darker shade of it in the light appearance; buttons and switches keep the colour as it is. In Settings the sample page on the tiles has its header bar in the theme's accent colour, and the sample tiles' Normal and Hover captions are no longer in capitals.
```

### 0.10.1

```
- Capture page takes the whole page on a scaled display (125%, 150%, remote desktop scaling) or in a zoomed tab. Before, the tile showed only its top-left part.
- Keep this picture and Keep this title work apart: Refresh, Capture page and Use site icon give a tile with a kept picture the site's new title, unless its title is kept too. A tile set to keep a picture it doesn't have gets one once (before, an open new tab downloaded its page again and again), and a picture that went missing from Firefox's storage is made again.
- Properties adds https:// to an address typed without it (example.com, localhost:8080), as New bookmark does, and refuses one that isn't an address. Before, the tile lost its picture and the old address came back.
- Folders: the mouse wheel turns one page per gesture, so a touchpad swipe no longer turns several pages. The Back tile works in a folder opened in a new tab, and a middle click on it opens the folder above in a new tab. A grid of one cell shows a folder's tiles, and an open folder follows a new background colour right away.
- Bookmarks folder: Settings asks before showing another folder on the dial, since the tiles of the one shown now lose their pictures. A folder outside the Bookmarks Menu is named /toolbar/…, /other/…, /mobile/… or /menu/… in every language of Firefox, as the hint under the field now says (before, "/toolbar/…" was never found), and backups exported so import in a Firefox of another language. A new bookmark next to a separator gets its tile, and the tiles keep following bookmark changes after one fails.
- Import and storage: an import that can't be stored leaves the settings, tiles and pictures as they were; a backup can't make the dial load a picture from another server; imported rows and columns stay within their limits; a large backup's pictures are converted a few at a time. When Firefox's storage refuses a theme or a tile picture, Settings says it isn't saved and the tile keeps the picture it had, instead of a change that is gone after a restart.
- Faster: after a bookmark change only the dial's own folder is read, not the whole Bookmarks Menu; Apply to tiles redraws open new tabs a few times a second and changes a bookmark only when its title changed; a new tab opened while Firefox starts builds its grid once, and new tabs no longer build the built-in themes.
```

### 0.10.0

```
- Grid lines: Settings › Grid › Grid lines draws lines between the cells, also where there is no tile. Show them always, or only while you drag a tile, to see where it can go. Choose solid, dashed or dotted, the colour, width and opacity, and a frame around the grid. The lines take no room, so tiles keep their sizes. They belong to the theme: themes you save or export keep them, and the built-in themes have them off.
- Croatian: every text is translated, and Hrvatski is in Settings › Page › Language.
- Translations reviewed in 10 languages: Firefox's own buttons and settings are named as Firefox shows them, and one thing has one word throughout.
- Smaller package: the files are packed without their comments, about a quarter smaller. Nothing else in the code changes, and each file starts with a line that links to its commented source on GitHub.
```

### 0.9.1

```
- Faster: Apply to tiles makes four pictures at a time; a burst of bookmark changes (a sync, a folder moved) redraws the dial once; Apply in Settings no longer sends pictures that didn't change.
- Refresh and Use site icon stop downloading an address that is a large file rather than a page.
- Number fields in Settings stay within their limits (rows and columns up to 50). A value an older version stored beyond them is brought within them once, so the footer no longer counts a change you didn't make.
- Fixes: titles of pages that aren't UTF-8 (such as windows-1251) are read correctly; a tile keeps its spinner while the dial is redrawn; Settings says "Applied" only once the settings are stored, and says so when they couldn't be saved; Apply or Ctrl+S pressed while a save is under way is no longer lost.
```

### 0.9.0

```
- Site icons and letter tiles: a tile's picture can be the site's own icon (right-click › Picture › Use site icon, or Properties › Site icon). The icons come only from the site itself, never from a favicon service; a site without one gets a letter tile.
- New tiles get: Settings › Grid › Thumbnails chooses whether a new tile starts with a screenshot, the site's icon, or the icon with a screenshot for sites without one. "Apply to tiles…" does the same for the tiles you have, and never replaces pictures you chose yourself. The Desktop, Retro PC and Retro Mono themes offer site icons when you use them.
- Icons from icon sets: Properties › Icon offers Outline (Tabler Icons), Pixel (Pixelarticons) and Retro color (SerenityOS). A set is downloaded only when you ask for it, checked against a fingerprint, works offline and can be removed again.
- Settings and Properties laid out for desktop windows: every Settings section is the same width, with its preview beside the settings; the Thumbnails settings moved to Grid; the Tile | Title switch sits on the style table, with a line on what each part is. Properties shows the tile as the dial draws it, beside its form, with where its picture comes from as tabs.
- Fixes: a bookmark removed from the end of a folder no longer leaves an empty cell there; a bookmark with a folder's name is no longer opened as that folder; changing only a tile's title or Keep picture keeps its picture; a picture that finishes after its tile was deleted is no longer kept; New bookmark refuses vbscript: addresses too.
```

### 0.8.0

```
- Click effects for tiles: Settings › Tiles › Click effect plays Press, Bounce, Ripple, Flash or Pulse ring when you click a tile. The sample tiles show it right away. Themes you save or export keep it. No effect when your system is set to reduce motion.
- Choose the language: Settings › Page › Language sets the language of the dial, Settings and the menus. By default it follows Firefox, as before.
- Every text is translated now: Settings, Properties, dialogs and messages in all 11 languages, with each language's plural forms, and the wording is more natural throughout. Hebrew is shown right to left.
- The picture controls in Properties and Settings move under the picture when a long label doesn't fit beside it.
- Fixes: opening a dialog on the dial no longer changes the light or dark mode of the dial page's own scrollbars and controls; Apply keeps its width in a narrow Settings window.
- Only for Firefox on the desktop: this version is no longer offered for Firefox for Android, which can't replace the new tab page.
```

### 0.7.0

```
- Five more built-in themes: Plum, a dark plum page with light grey rounded borders, for a large grid with groups of sites; Dusk, violet glass tiles over a sunset; and Desktop, Retro PC and Retro Mono, which turn square tiles with icon pictures into a computer desktop.
- Tahoma and Verdana join the title fonts.
```

### 0.6.0

```
- The background, Back and folder pictures from Settings are stored as WebP in their own entries, so a tile change no longer rewrites them: far less writing with a large background picture. A background picture is kept up to 2560 px.
- New folder, Back and loading pictures: sharp at any size, on light and dark tiles. The loading spinner shows again on tiles that start without a picture.
- Capture in a new tab: a page that never finishes loading is captured after 30 seconds, the tab is always closed, and nothing is captured if another tab is in front by then.
- Properties of a tile deleted meanwhile says "This tile no longer exists" instead of failing.
- New bookmark refuses javascript: and data: addresses.
- Startup never hangs: if Firefox can't read the stored data, Quick Dial NG tries again, then starts with the defaults without overwriting your data.
- Fixes: the tile menu on a folder's Back tile; Capture in folders whose names contain & # ? or %; dropping a tile on itself; folder pictures set to original size were stretched; an import during a bookmark sync could wait forever; an empty folder showed page 0 of 0.
- For Firefox on the desktop only: Firefox for Android doesn't let extensions replace the new tab page.
```

### 0.5.0

```
- Settings open in their own tab, with a sidebar and two columns on wide screens. Firefox's Add-ons page opens them too (Options).
- The toolbar button opens Settings, or the dial in a new or the current tab (Settings › Page). Its right-click menu has both. Existing installs keep what they had.
- Ctrl+S applies, Discard changes goes back to what the dial uses, and Firefox asks before closing Settings with changes not applied.
- Toolbar and add-on icons: the bottom-right tile is filled, like the website's icon.
```

### 0.4.1

```
First version on addons.mozilla.org.
- Themes: Classic and Anori built in; save, export and import your own.
- New tile styles: glass and blur, shadows, hover effects, title fonts, titles over the picture.
- Accent colour for the settings windows.
- New monochrome toolbar icon that follows Firefox's light or dark theme.
- Refresh loads the page in a sandbox, so none of its scripts run.
```

## Notes to Reviewer

See [Notes to Reviewer](README.md#notes-to-reviewer) in the release README.
