# addons.mozilla.org listing

The texts of Quick Dial NG's page on addons.mozilla.org (AMO), kept here so the listing and the GitHub documentation stay the same. When a feature changes, update this file together with the [README](../README.md), then bring the AMO page up to date with [`amo.js`](amo.js): `node release/amo.js info` shows what differs, `listing` updates the summary and description, `previews <png>...` replaces screenshots (each in the place of the one with the same caption), `previews-set` makes them exactly the table below, in its order (for a new set), and `icon` replaces the icon. The release notes reach AMO with each version through the Release workflow.

The description uses AMO's limited Markdown: `**bold**`, `_italic_`, `[links](https://…)`, `` `code` ``, `>` quotes and `-`/`1.` lists. HTML tags and `#` headings are not supported (AMO shows HTML as plain text), so section titles are bold lines. Keep a blank line between paragraphs and before each list.

## Name

```
Quick Dial NG
```

## Summary

At most 250 characters (now 230).

```
A speed dial for the new tab, made of your own bookmarks, with screenshots, site icons or your own pictures, folders and themes. I built it for myself, to make Quick Dial start faster and look the way I like. Nothing is collected.
```

## Description

```markdown
Quick Dial NG is the new tab page I use every day. It's a grid of tiles, and each tile is one of my bookmarks.

I used [Quick Dial](https://addons.mozilla.org/firefox/addon/quick-dial/) by MatMoul and liked it. But my dial grew, and Firefox was starting slower because of it. So I forked it and rebuilt how the pictures are stored. On my own profile, 10.5 MB of pictures became about 1.5 MB, and Firefox starts faster. After that I couldn't stop, so now it has themes, site icons and a dial that can look like a computer desktop.

**How it works**

Tiles are the bookmarks of one folder, "Quick Dial". Add a bookmark there and it's on the dial. Make a subfolder and you get a folder tile. Firefox Sync carries the tiles to your other computers (the pictures stay on each one). You can also add, edit, move and delete tiles right on the page.

**Pictures**

A tile can show a screenshot of the site as you see it, signed in. Or the site's own icon, or a letter if it has none. Or an icon from an open icon set, downloaded only if you ask for it. Or any picture you upload, drag in or paste.

**Looks**

Rows, columns, tile shape, margins, titles and background are all yours to set. If you'd rather not, pick a theme. Classic is the original Quick Dial look, Anori and Dusk have glass tiles, Plum suits a large grid with groups of sites, and Desktop, Retro PC and Retro Mono turn the dial into a computer desktop with icons. Your own themes can be saved and shared as .json files.

**What it doesn't do**

No account, no cloud, no ads, no favicon services. Nothing is collected or sent anywhere. Settings and pictures stay in your Firefox profile. "Export backup" saves everything to one file if you want to move it. If you're coming from Quick Dial, "Import from Quick Dial…" in the right-click menu brings your tiles as they are.

**Good to know**

Quick Dial NG also sets itself as the home page, so the dial opens when Firefox starts. Firefox asks once whether to keep this, and you can change it in Firefox Settings › Home.

**Permissions**

- Bookmarks: the tiles are bookmarks.
- Access to all websites: to capture a site's picture, read its title and get its icon. An icon set comes from this project's GitHub releases, only when you download it.
- Tabs: opens the site in a background tab for a capture, then closes it. It also opens the dial or Settings from the toolbar button.
- Menus: the right-click menus on the dial and the toolbar button.
- Storage: settings, themes and pictures.

For Firefox on the desktop, version 140 or later. In 12 languages, including Ukrainian, Croatian, German and Polish. It follows Firefox's language, or the one you choose in Settings.

It's a one-person project, open source under MPL 2.0. If something is broken or missing, tell me on [GitHub](https://github.com/YuriyWozniak/quickdial-ng/issues). I read everything.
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
