# Release

A release goes to addons.mozilla.org (AMO), where Mozilla reviews and signs it, and the same signed file goes to GitHub Releases. The two workflows do both. [`release.js`](release.js) does the same steps on a PC, for when a workflow can't.

| File | What it is |
|---|---|
| [`amo-listing.md`](amo-listing.md) | The texts of the AMO page and every version's release notes |
| [`amo-listing/`](amo-listing/) | The AMO page's summary, description and captions in the other languages |
| [`release.js`](release.js) | Builds, signs and publishes a version by hand (below) |
| [`notes.js`](notes.js) | A version's release notes from `amo-listing.md`; `--check` is the CI's release-notes check |
| [`lint.js`](lint.js) | `web-ext lint` on a package, with the warning the desktop-only manifest is allowed |
| [`strip.js`](strip.js) | Takes the comments out of the package ([Comments in the package](#comments-in-the-package)) |
| [`amo.js`](amo.js) | Keeps the AMO page up to date ([The listing](#the-listing-on-addonsmozillaorg)) |
| [`make-icon-sets.js`](make-icon-sets.js) | Makes the icon picker's downloadable sets ([Icon sets](#icon-sets)) |
| [`make-amo-icon.js`](make-amo-icon.js) | Makes `amo-icon.png` from `amo-icon.svg`, the website's logo (the extension's monochrome icon fades into AMO's dark theme) |

## With GitHub Actions (the usual way)

1. Bump `version` in `src/manifest.json` and turn the `### Next version` heading of the release notes in [amo-listing.md](amo-listing.md) into `### <version>`, in a pull request into `develop`; merge it once CI is green. CI fails on a version that isn't tagged yet and has no notes.
2. On GitHub: **Actions › Release › Run workflow**, branch `develop`, enter the version. Tick *Dry run* to only test, lint and build the package.
   - It checks that the version is the one in `src/manifest.json` and wasn't submitted before, runs all of CI, and builds the AMO package (the source without `update_url` and without comments, linted with the listed rules) and the source code archive for Mozilla's reviewers (see [Comments in the package](#comments-in-the-package)).
   - The *submit to AMO* job then waits for you: open the run and choose **Review deployments › amo › Approve**. It uploads the package to AMO with the source code archive, the release notes and the [Notes to Reviewer](#notes-to-reviewer), and tags the commit `v<version>`.
3. Mozilla reviews the version (hours to days). The **Publish** workflow checks AMO every 3 hours; once the version is approved it downloads the signed file, checks it against AMO's hash and the tagged source, and creates the GitHub release with the notes and the `.xpi`. To publish sooner, run Publish by hand.

The package and its metadata stay downloadable from the Release run for 30 days.

Each version is for **Firefox on the desktop** only: the metadata asks for that, and if AMO adds Firefox for Android anyway, the *submit to AMO* job takes it off with `node release/amo.js compat <version>`. If that step fails (it doesn't stop the release; AMO sometimes throttles edits for an hour), run the same command on the PC later or untick Android on the version's page. AMO throttles uploads too: the job waits and tries again up to 3 times when AMO asks for at most 5 minutes; after a longer throttle, run Release again later. Up to 0.7.0 the manifest had `gecko_android`, and AMO doesn't let anyone change what the manifest sets, so those versions stay listed for Android.

One-time setup (done once per repository): **Settings › Environments › amo** has you as required reviewer and allows only `develop`. Its secrets `AMO_JWT_ISSUER` and `AMO_JWT_SECRET` are the two values of the AMO API key ([Manage API Keys](https://addons.mozilla.org/developers/addon/api/key/)); they are used only by the *submit to AMO* job and never appear in logs.

GitHub turns off scheduled workflows in a repository without activity for 60 days; if Publish stops, enable it again on the Actions tab or run it by hand.

## By hand on the PC

For when a workflow can't do its part (0.10.0, for one, was put on GitHub from the PC after the Publish job failed), or to look at a package before it is submitted.

### Requirements

- Node.js 18 or later and git, with push access to the repository.
- `npm ci` in this folder (the versions in `package-lock.json`, the same the workflows use): [web-ext](https://github.com/mozilla/web-ext), and the parsers `strip.js` checks its work with. An existing web-ext install can be used instead (`webExtDir` below); `strip.js` still needs this folder's packages.
- An AMO API key ([Manage API Keys](https://addons.mozilla.org/developers/addon/api/key/)) in a text file **outside the repository**:
  ```
  JWT_ISSUER=user:12345:678
  JWT_SECRET=...
  ```
- A GitHub login: either the `GITHUB_TOKEN` environment variable or a login stored in Git Credential Manager (the script asks git for it and never prints it).

### Configuration

Copy `config.example.json` to `config.local.json` (ignored by git) and adjust the paths. Relative paths are relative to the config file.

| Key | Environment variable | Default | Meaning |
|---|---|---|---|
| `amoKeyFile` | `QDNG_AMO_KEY_FILE` | none (required to sign) | The AMO API key file. |
| `webExtDir` | `QDNG_WEB_EXT_DIR` | this folder | A folder whose `node_modules` contains `web-ext`. |
| `outDir` | `QDNG_OUT_DIR` | `release/signed` (ignored by git) | Where packages and signed `.xpi` files are kept. |

Environment variables override the config file.

### Submitting a version to addons.mozilla.org

The add-on ID is registered on AMO, and every version since 0.4.1 is a listed one: reviewed and signed by Mozilla, and updated by Firefox from AMO. AMO refuses `update_url` in listed versions; the source keeps it for the old GitHub builds (see [Self-hosted builds](#self-hosted-builds-up-to-040)), and `--amo` removes it from the package.

1. Bump the version with its notes in a pull request, as in step 1 above (a version already signed, listed or not, can't be used again).
2. Build and check the package:
   ```
   node release/release.js <version> --amo
   ```
   It lints the source without `update_url` and without comments with the listed rules (`release/lint.js` without `--self-hosted`) and saves `quickdial-ng-<version>-amo.zip` in the output folder, with `quickdial-ng-<version>-source.zip` (the repository at the commit) beside it.
3. On [My Add-ons](https://addons.mozilla.org/developers/addons) open Quick Dial NG › **Upload New Version**, choose **On this site** and upload the `-amo.zip`. Untick **Firefox for Android** under compatibility if it's ticked: Android doesn't let extensions replace the new tab or home page and has no bookmarks API, so the manifest has no `gecko_android`.
   - When asked whether the package needs its source code, answer yes and upload `quickdial-ng-<version>-source.zip`: the comments were removed by a script ([Comments in the package](#comments-in-the-package)).
   - **Release notes**: the version's notes from [amo-listing.md](amo-listing.md) (`node release/notes.js <version>` prints them).
   - **Notes to Reviewer**: the [text below](#notes-to-reviewer), with the version in place of `<version>`.

### Putting a signed version on GitHub

Once Mozilla has approved a version, download the signed file from the version's page on AMO and publish it:

```
node release/notes.js <version> --out notes.md
node release/release.js <version> --xpi quickdial-ng-<version>.xpi --notes notes.md --dry-run
node release/release.js <version> --xpi quickdial-ng-<version>.xpi --notes notes.md
```

It checks the file (signed by Mozilla, the right version, and the files of the commit without comments, `manifest.json` without `update_url`), tags the commit `v<version>` if the Release workflow hasn't, and creates the GitHub release with the notes and the `.xpi`.

### What release.js does

`release.js` takes a version that is already committed in `src/manifest.json`. Every step checks whether it was already done and skips it, so after a failure (e.g. a network error) just run the same command again.

1. **Commit.** Uses the last commit on `origin/develop` that changed `src/` (or `--commit`). Checks that its `src/manifest.json` has the requested version.
2. **Lint and sign.** Exports `src/` exactly as it is at that commit (not your working copy), removes its comments ([Comments in the package](#comments-in-the-package)) and lints the result with `release/lint.js`; any error or warning stops the release (dry runs included), except the one in `ALLOWED_WARNINGS`: the manifest has no `gecko_android` (desktop only), so the linter warns that `data_collection_permissions` needs Firefox for Android 142. The CI lints the same package with the same script. With `--amo` it stops here, with the package and the source code archive in the output folder. Otherwise, without `--xpi`, it signs the package as an *unlisted* add-on with `web-ext sign` ([Self-hosted builds](#self-hosted-builds-up-to-040)). If the signed file is already in the output folder, signing is skipped.
3. **Verify.** Checks that the `.xpi` is signed by Mozilla (`META-INF/mozilla.rsa`), has the right version and contains exactly the source files of the commit without comments, or as they are (the versions released before comments were removed, up to 0.9.1, and builds made with `--keep-comments`). An AMO file may lack `update_url`.
4. **Tag.** Tags the commit as `v<version>` and pushes the tag. It stops if the tag already exists at another commit.
5. **GitHub release.** Creates the release *Quick Dial NG &lt;version&gt;* with the notes from `--notes` and attaches the `.xpi`.
6. **updates.json.** Only for a self-hosted (unlisted) file; skipped for a file signed through AMO, which has no `update_url`.

| Option | Meaning |
|---|---|
| `--notes <file>` | Release notes (Markdown). Only used when the release is created. |
| `--commit <rev>` | Release this commit instead of the last one that changed `src/`. |
| `--xpi <file>` | Use an already signed file instead of the output folder; no signing. |
| `--amo` | Only build the package for a listed version on AMO; no signing, tag or release. |
| `--no-updates-json` | Publish a self-hosted release without offering it as an automatic update. |
| `--keep-comments` | Package the source with its comments (for trying something out; releases are made without them). |
| `--config <file>` | Use another config file. |
| `--dry-run` | Check everything and report what would be done, without signing, tagging, uploading or committing. |

A version can be signed only once on AMO. If something is wrong with a signed build, fix it and release the next version.

### Self-hosted builds (up to 0.4.0)

Versions 0.3.4 to 0.4.0 were signed as *unlisted* add-ons and installed from GitHub; Firefox updates those copies through [`updates.json`](../updates.json), whose entries now lead them to 0.4.1 and from there to AMO. `release.js` without `--amo` or `--xpi` still makes such a release: it signs the package unlisted (Mozilla's approval usually takes a few minutes), saves it as `quickdial-ng-<version>.xpi`, and in step 6 adds the version to `updates.json` with its download link and `sha256` hash, then commits and pushes to `develop`. Since `develop` is protected, that push is refused: use `--no-updates-json` and add the entry in a pull request. Nothing needs this today; it is kept for a build outside AMO.

## The listing on addons.mozilla.org

The AMO page (summary, description, screenshots, icon) is kept in [amo-listing.md](amo-listing.md), with its translations in [amo-listing/](amo-listing/), and brought up to date with [`amo.js`](amo.js), which uses the same API key, from `AMO_JWT_ISSUER`/`AMO_JWT_SECRET` or the key file above. The commands are listed at the top of `amo-listing.md`; `node release/amo.js info` shows what differs. The release notes reach AMO with each version.

## Comments in the package

`src/` keeps its comments; the package doesn't. [`strip.js`](strip.js) removes them from the scripts, stylesheets and pages, and the lines that held nothing else. Nothing else changes: no minifying, and names, layout and the other lines stay as they are. Each of these files starts instead with one line that names the version, the licence (MPL-2.0) and the commented file at the version's tag (`https://github.com/YuriyWozniak/quickdial-ng/blob/v<version>/src/<file>`). Line numbers in the package therefore differ from `src/`.

Every file it changes is checked: a script must parse to the same syntax tree (espree, the parser ESLint uses), a stylesheet to the same rules (css-tree), and a page may differ only in comments and spaces. Anything else stops the release. A page with code of its own (an inline `<script>` or `<style>`) is refused: code belongs in `.js` and `.css` files. The CI runs `test/release/strip.test.js` and, when `strip.js` changes and for a release, all integration suites on the package without comments (the `package-tests` job). To see the package's files: `node release/strip.js src <empty folder>` (after `npm ci` in this folder).

Mozilla's policy asks for the original source of code that was processed before packaging, with the steps that reproduce it. So every submission, listed or unlisted, uploads the repository at the commit as its source code (`quickdial-ng-<version>-source.zip`), and the Notes to Reviewer say how to make the package from it.

## Icon sets

The icon picker's sets (Properties › Icon) are not in the package. Each is a file of a release of this repository tagged `icons-<n>`, which the extension downloads only when the user clicks **Download**, and checks against the size and SHA-256 fingerprint in `src/iconsets.json`. Each set there has its own address, so a release holds only the sets that changed in it: `icons-1` has all three, and a later `icons-2` might hold only `outline.json`, while pixel and retro still come from `icons-1`. A set that didn't change keeps its address and fingerprint, so installed copies don't offer to download it again.

Copies of the extension already installed keep checking a tag's files against their own `src/iconsets.json`, so **never replace the files of a published tag**: make a new tag instead. The script refuses a tag that `src/iconsets.json` already uses.

An old tag can be **deleted** once the current version no longer points at it and few users are left on the versions that do. Those users lose nothing they have: downloaded sets and the icons on their tiles stay. Only a new download from such a version finds the file gone (HTTP 404 or 410), and the picker then says the set is no longer available for this version, and asks them to update Quick Dial NG and try again. Before deleting a tag, check with `git log -p -- src/iconsets.json` which versions still point at it.

To update a set (for example a newer Tabler Icons):

1. From `test/` (it uses the tests' Playwright to draw the retro picture), name the new tag and the sets to make again:
   ```
   node ../release/make-icon-sets.js <work folder> icons-2 outline
   ```
   With no set named, it makes all three. It downloads only those sets' sources into the work folder. A set whose file comes out the same as before keeps its address; a changed one is written to `<work folder>/icon-sets/icons-2/` and gets the new address in `src/iconsets.json`. The script lists the files to publish; if nothing changed, it says so and changes nothing.
2. Publish only those files, without making the release the latest one (that stays the extension's):
   ```
   gh release create icons-2 <work folder>/icon-sets/icons-2/outline.json --repo YuriyWozniak/quickdial-ng --target develop --title "Icon sets 2" --notes "Tabler Icons <version> for the icon picker (see README, Icons from icon sets)." --latest=false
   ```
3. Commit `src/iconsets.json` in a pull request. The next version of the extension downloads the changed set from the new tag, and offers **Update** to users who downloaded it from an older one.

## Notes to Reviewer

Sent with every version: the Release workflow fills in the version (`notes.js` reads the block below, so keep its first line as it is); by hand, paste it with the version in place of `<version>`.

Notes to Reviewer:

```
Quick Dial NG is an independent fork of Quick Dial by MatMoul (MPL 2.0): a speed dial on the
new tab page (chrome_url_overrides) and the home page (chrome_settings_overrides), with tiles
from a bookmarks folder. Source: https://github.com/YuriyWozniak/quickdial-ng (tag v<version>).
No third-party code. No data is collected or sent.

Source code: the package is the src/ folder with its comments removed, nothing else: no minifying,
no bundling, names and layout as written. Each .js, .css and .html file starts with one line that
links to its commented original. The source code upload is the repository at the version's commit.
To make the package from it (Node.js 18 or later):
  cd release && npm ci && node strip.js ../src ../package
../package then holds the package's files byte for byte, except manifest.json: in the AMO package
it is written again without browser_specific_settings.gecko.update_url (that is for the
self-hosted GitHub builds), otherwise the same.

Permissions:
- bookmarks: tiles are the bookmarks of one folder ("Quick Dial"), kept in sync both ways.
- <all_urls>: "Capture in a new tab" takes tabs.captureVisibleTab of the site in a muted
  background tab; "Refresh" downloads the page (XMLHttpRequest,
  js/background/siteinfos.js, app.SiteInfos.fromFrame) to read its title. That page is placed in an iframe with
  sandbox="allow-same-origin" (no allow-scripts) via srcdoc, so none of its scripts run; only
  http/https addresses are fetched.
- tabs: create, activate and close that capture tab; open the dial or the Settings tab from the
  toolbar button, and bring an already open Settings tab forward (tabs.query, matched by the
  add-on's own html/settings.html address).
- contextMenus: right-click menu on the dial page and on the toolbar button.
- storage: settings, themes and tile pictures.
- Icon sets (Properties > Picture > Icon): none is in the package. Only when the user clicks
  Download is a set fetched (fetch, credentials omitted, js/background/iconsets.js) from the
  address src/iconsets.json gives it: a file of this project's GitHub releases (icons-<n>,
  e.g. https://github.com/YuriyWozniak/quickdial-ng/releases/tag/icons-1). It is refused
  unless its size and SHA-256 match src/iconsets.json, then kept in storage.local.
  The files are data only (icon names, search words, SVG path markup, one PNG), never code;
  release/make-icon-sets.js makes them from Tabler Icons, Pixelarticons and SerenityOS.

To test: open a new tab; tiles are the bookmarks of Bookmarks Menu > Quick Dial (created if
missing). Right-click the page for New > Bookmark and Quick Dial NG Settings; right-click a tile
for Properties, Refresh and Capture in a new tab. The toolbar button opens Settings in its own tab
(also Add-ons > Quick Dial NG > Options); Settings > Themes applies the built-in Anori theme.
```
