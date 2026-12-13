# addons.mozilla.org listing

The texts of Quick Dial NG's page on addons.mozilla.org (AMO), kept here so the listing and the GitHub documentation stay the same. When a feature changes, update this file together with the [README](../README.md), then bring the AMO page up to date with [`amo.js`](amo.js): `node release/amo.js info` shows what differs, `listing` updates the summary and description, `previews <png>...` replaces screenshots (each in the place of the one with the same caption), `previews-set` makes them exactly the table below, in its order (for a new set), and `icon` replaces the icon. The release notes reach AMO with each version through the Release workflow.

The description uses AMO's limited Markdown: `**bold**`, `_italic_`, `[links](https://…)`, `` `code` ``, `>` quotes and `-`/`1.` lists. HTML tags and `#` headings are not supported (AMO shows HTML as plain text), so section titles are bold lines. Keep a blank line between paragraphs and before each list.

## Name

```
Quick Dial NG
```

## Summary

At most 250 characters (now 211).

```
A speed dial for the new tab, built from your own bookmarks. Screenshots, site icons or your own pictures, folders, themes. I made it for myself because I wanted Quick Dial to start faster. Nothing is collected.
```

## Description

```markdown
This is the new tab page I use every day. A grid of tiles, nothing more, and every tile is one of my bookmarks.

Before it I used [Quick Dial](https://addons.mozilla.org/firefox/addon/quick-dial/) by MatMoul, and I liked it. Then my dial grew and Firefox began to start slower. That was enough to fork it and redo how the pictures are stored. On my own profile 10.5 MB of pictures went down to about 1.5 MB, and Firefox starts faster. I should have stopped there. I didn't, so now there are themes, site icons and a dial that can pretend to be a computer desktop.

**How it works**

There is one bookmarks folder called "Quick Dial". Whatever you put in it shows up as a tile. A subfolder becomes a folder tile. These are ordinary bookmarks, so Firefox Sync takes them to your other computers by itself (only the pictures stay where they were made). And yes, you can add, edit, drag and delete tiles right on the page, no need to open the bookmarks manager.

**Pictures**

A tile can show a screenshot of the site the way you see it, signed in and all. Don't like screenshots? Use the site's own icon. A site without an icon gets a letter. There are also three open icon sets, downloaded only if you ask. Or just paste, drop or upload any picture you have.

**Looks**

Almost everything can be changed. Rows and columns, tile shape, margins, titles, the background. Grid lines too, if you want to see the cells, all the time or just while you drag a tile. If that sounds like work, pick a theme and be done. Classic looks like the original Quick Dial. Anori and Dusk have glass tiles. Plum is for a big grid with sites in groups. Desktop, Retro PC and Retro Mono make the dial look like a computer desktop with icons. Made a look you like? Save it as your own theme, or export it to a .json file and give it to somebody.

**What it doesn't do**

No account. No cloud. No ads, no favicon services. Nothing is collected and nothing is sent anywhere, your settings and pictures stay in your Firefox profile. If you need them on another PC, "Export backup" puts everything in one file. Coming from Quick Dial? Right-click the page, choose "Import from Quick Dial…", and your tiles arrive as they were.

**One thing to know**

Quick Dial NG also makes itself the home page, so you see the dial when Firefox starts. Firefox will ask you once if that's okay. Changed your mind later? Firefox Settings › Home.

**Permissions**

It asks for a few, and here is what each one is for.

- Bookmarks. The tiles are bookmarks.
- Access to all websites. Needed to take a site's picture, read its title and fetch its icon. Icon sets come from this project's GitHub releases, and only when you download one.
- Tabs. A capture opens the site in a background tab and closes it afterwards. The toolbar button also opens the dial or Settings.
- Menus. The right-click menus on the dial and on the toolbar button.
- Storage. Settings, themes and pictures have to live somewhere.

Works in Firefox 140 or later, on the desktop only. It speaks 12 languages, Ukrainian, Croatian, German and Polish among them, and follows Firefox's language unless you pick another in Settings.

I make this alone. It's open source (MPL 2.0). If something is broken or missing, tell me on [GitHub](https://github.com/YuriyWozniak/quickdial-ng/issues). I read everything.
```

## Categories and details

| Field | Value |
|---|---|
| Categories | Tabs, Bookmarks |
| Homepage | `https://github.com/YuriyWozniak/quickdial-ng` |
| Support site | `https://github.com/YuriyWozniak/quickdial-ng/issues` |
| Support email | (none) |
| License | Mozilla Public License 2.0 |
| Privacy policy | None needed: nothing is collected. |
| Compatibility | Firefox (desktop) only; untick Firefox for Android. |
| Add-on icon | [`amo-icon.png`](amo-icon.png) (128×128; AMO doesn't use the SVG icon from the manifest). Remake it after changing `src/img/icon.svg`: `node ../release/make-amo-icon.js` in `test/`. |

## Screenshots

The seven main pictures from [`screenshots/`](../screenshots/), in this order (the first one is the main picture of the listing). The [`screenshots/website/`](../screenshots/website/) ones are for the website only. When a screenshot is added or renamed, add its caption here.

| # | File | Caption |
|---|---|---|
| 1 | [`dial-desktop.png`](../screenshots/dial-desktop.png) | Your dial as a desktop: icons with their names on your wallpaper, in columns at the edges, with folders. |
| 2 | [`dial-zones.png`](../screenshots/dial-zones.png) | A large grid with your sites grouped in its corners and room between the groups. |
| 3 | [`dial-categories.png`](../screenshots/dial-categories.png) | Sorted by category: each group keeps its favourites as tiles and the rest in folders. |
| 4 | [`dial-folder.png`](../screenshots/dial-folder.png) | A folder opened on the dial, with the Back tile. |
| 5 | [`dial-anori.png`](../screenshots/dial-anori.png) | The usual speed dial in the built-in Anori theme: glass tiles and titles over the pictures. |
| 6 | [`settings.png`](../screenshots/settings.png) | Settings › Themes: preview a theme, apply it, or save, export and import your own. Settings follow Firefox's light or dark mode. |
| 7 | [`properties.png`](../screenshots/properties.png) | Bookmark properties: the tile as the dial shows it, with its picture from the page, the site's icon, an icon set or your own image. |

## Release notes

The "Release notes" field of each version on AMO; the same text goes to the GitHub release (`--notes`). Newest first.

### Next version

Notes gathered for the next version; this heading becomes its number with the version bump.

```
- Capture page takes the whole page on a scaled display (125%, 150%, remote desktop scaling) or in a zoomed tab. Before, the tile showed only the top-left part of it.
- Keep this picture and Keep this title now work apart: Refresh, Capture page and Use site icon give a tile with a kept picture the site's new title, unless its title is kept too.
- A tile set to keep its picture but left without one (its address changed in the Library, or a backup without its picture) gets a picture once. Before, an open new tab downloaded its page again and again.
- A tile picture that went missing from Firefox's storage is made again, instead of leaving an empty tile.
- Properties: an address typed without https:// (example.com) gets it, as in New bookmark, and one that isn't an address is refused. Before, the tile lost its picture and the old address came back.
- An address with a port, such as localhost:8080, gets https:// too, in New bookmark and Properties. Before, it was saved as typed, as if "localhost" were its scheme.
- A new bookmark next to a separator in the dial's bookmarks folder gets its tile. Before, the separator could keep it off the dial for good.
- When the tiles fail to follow a bookmark change (a bookmarks folder setting that isn't a path, for one), later changes still reach them. Before, the tiles stopped following the bookmarks until Firefox was restarted.
- Settings asks before showing another bookmarks folder on the dial, since the tiles of the folder shown now lose their pictures. Cancel applies nothing.
- The mouse wheel turns one page per gesture: a touchpad swipe no longer turns several pages at once. With a mouse, turn the wheel notch by notch to go page by page.
- The Back tile opens the folder above also in a folder opened in a new tab, and a middle click on it opens that folder in a new tab. Before, it did nothing there.
- An open folder follows a new background colour right away. Before, it kept the old one until reloaded.
- With a grid of one cell, a folder shows its tiles (without the Back tile). Before, it showed only Back.
- A bookmarks folder that starts with "/" names Firefox's top folders as /menu, /toolbar, /other or /mobile, in every language of Firefox (their titles as Firefox shows them still work). Export writes them so, and the backup imports in a Firefox of another language. Before, "/toolbar/…" was never found.
- An import that can't be stored (Firefox's storage full, for one) leaves the settings, tiles and pictures as they were. Before, the tiles could be left without their pictures.
- An imported backup can't make the dial load a background or folder picture from another server, nor leave the dial blank with a picture value that isn't one: such a value gets the default.
- Imported settings with numbers written as text (rows, columns) are kept within their limits too.
- Import converts the pictures of a backup a few at a time, so a large backup no longer takes all of them into memory at once.
- A theme saved, imported or deleted when Firefox's storage refuses it (storage full, for one) is said to be not saved, and the list stays as it was. Before, the change showed as done and was gone after a restart.
- When Firefox's storage refuses a new tile picture, the tile keeps the picture it had. Before, it showed the new one until Firefox was restarted, then the old one, or none.
- Apply to tiles no longer has the dial read its bookmarks folder again for the bookmark changes it makes itself.
- When a bookmark changes, Quick Dial NG reads only its own bookmarks folder, not all bookmarks of the Bookmarks Menu on the way to it: faster with many bookmarks.
- Apply to tiles redraws open new tabs a few times a second instead of after every tile, and draws only the icon a tile gets. Refresh, Capture page, Use site icon and Apply to tiles change a tile's bookmark only when its title changed.
- A new tab opened while Firefox starts builds its grid and styles once instead of twice.
- New tabs no longer build the built-in themes, which only Settings shows. In Settings, each key press in a field reads the form once, and the theme cards are compared with it without going through every theme again.
- Settings › Grid › Bookmarks folder says how to name a folder outside the Bookmarks Menu: start with /toolbar/, /other/, /mobile/ or /menu/, as in /toolbar/Quick Dial.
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

See [Publishing on addons.mozilla.org](README.md#publishing-on-addonsmozillaorg-listed) in the release README.
