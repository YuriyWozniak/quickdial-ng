// Quick Dial NG — background page: stored settings and node tree, their upgrades from older
// versions, and the user's own themes. Storage keys: version, settings, node, themes, the pictures picked in
// Settings (picture_*, see Settings.PICTURES); tile pictures: images.js.
app.Settings = {};

app.Settings.DATA_VERSION = QDCommon.DATA_VERSION; // Of the stored data and of backups
app.Settings.ORIGINAL_VERSION = 4; // The last data version of the original Quick Dial: tile pictures inside the tile tree (see _upgrade)
app.Settings.SNAPSHOT_DELAY = 2000; // ms a page is given after loading before its picture is taken, until the user sets another
app.Settings.DIAL_COLOR_KEY = 'dialBackgroundColor'; // localStorage key of the dial's colour (rememberBackground); the same in js/dialbg.js

app.Settings.defaults = function(){ // Default settings of a new install: layout and behaviour here, the look from the Classic theme
	const ImageMode = QDCommon.ImageMode, OpenIn = QDCommon.OpenIn;
	return QDThemes.apply({
		backgroundImage: null,
		backgroundMode: ImageMode.stretch,
		menuShowAdd: true,
		toolbarAction: 'settings',
		language: '', // Firefox's (see language.js)
		grid: {
			rows: 4,
			columns: 5,
			ratioX: QDCommon.TILE_RATIO_X,
			ratioY: QDCommon.TILE_RATIO_Y,
			backNode: true,
			backIcon: QDCommon.BACK_ICON,
			backIconMode: ImageMode.original,
			folderIcon: QDCommon.FOLDER_ICON,
			folderIconMode: ImageMode.stretch,
			openBookmarkMethod: OpenIn.thisTab,
			openFolderMethod: OpenIn.thisTab,
			newTilePicture: QDCommon.TilePicture.page,
			cells: {
				snapshotDelay: app.Settings.SNAPSHOT_DELAY
			},
			root: 'Quick Dial',
		}
	}, QDThemes.CLASSIC);
};

app.Settings.LOAD_RETRIES = 2; // More attempts when the stored data can't be read, LOAD_RETRY_DELAY ms apart
app.Settings.LOAD_RETRY_DELAY = 1000;

// Loads settings and nodes. The promise always resolves, so the dial pages waiting on app.ready never hang:
// when the stored data can't be read even after a few attempts, the defaults are used, and nothing is saved
// automatically (that would replace the user's data) until the user saves settings or imports a backup.
app.Settings.init = function(){
	return app.Settings._load(app.Settings.LOAD_RETRIES);
};
app.Settings._load = function(retries){ // Promise: resolves once app.settings and app.node are set
	return app.Settings._read().catch(e => {
		if(retries > 0){
			return new Promise(resolve => setTimeout(resolve, app.Settings.LOAD_RETRY_DELAY)).then(() => app.Settings._load(retries - 1));
		}
		console.error('Quick Dial NG: the stored settings could not be loaded; the defaults are used and not saved', e);
		app.Settings._loadFailed = true;
		app.settings = app.Settings.defaults();
		app.node = { children: [] };
	});
};
app.Settings._read = function(){
	const pictureKeys = Object.keys(app.Settings.PICTURES); // Read with the settings: the dial needs them for its first paint
	// Tile pictures are stored under their own keys and loaded on demand (see app.Images)
	return browser.storage.local.get(['version', QDCommon.WRITTEN_BY, 'settings', 'node', 'themes'].concat(pictureKeys)).then(data => {
		app.Themes.list = QDThemes.cleanList(data.themes);
		delete data.themes;
		const stored = {};
		for(const key of pictureKeys){
			if(key in data) stored[key] = data[key];
			delete data[key];
		}
		const isNewProfile = Object.keys(data).length == 0 || !data.settings;
		if(isNewProfile) data = { version: app.Settings.DATA_VERSION, settings: app.Settings.defaults(), node: { children: [] } };
		app.Settings._upgrade(data);
		const isCompleted = app.Settings._complete(data);
		app.settings = data.settings;
		app.node = data.node;
		const { resolved, missing } = app.Settings.resolvePictures(app.settings, stored);
		app.Settings._savedPictures = {}; // What storage holds, so the next save writes or removes only what differs
		for(const key in stored) app.Settings._savedPictures[key] = resolved.includes(key) ? stored[key] : null;
		const inline = app.Settings._pictures(app.settings);
		let migrated = Object.keys(inline).some(key => !resolved.includes(key)) // Pictures still inside the stored settings (before 0.5.1) move to their own keys,
			|| Object.keys(stored).some(key => !resolved.includes(key)) // a stored picture nothing points at is removed,
			|| missing.length > 0 // the default replaces a picture that is gone,
			|| isCompleted; // and so is data that lacked its tile tree, or that another version wrote
		if(missing.length) console.warn('Quick Dial NG: pictures missing from storage, the defaults are used: ' + missing.join(', '));
		if(app.Settings.migrate(app.settings)) migrated = true; // Style settings added in later versions start at their Classic values too (limitValues)
		const isOriginalData = data.version == app.Settings.ORIGINAL_VERSION;
		if(isOriginalData || isNewProfile){ // Stored in the current layout before the load is done
			// The original Quick Dial's data: its pictures first move out of the tile tree into their own keys (WebP)
			const picturesMoved = !isOriginalData ? Promise.resolve() : app.Images.extractFromTree(app.node)
				.catch(e => console.error('Quick Dial NG: moving the pictures out of the tile tree failed', e));
			return picturesMoved.then(() => app.Settings.save().catch(() => {})); // A failed save is not a failed load: it is logged, and tried again on the next save
		}
		app.Settings._lastSaved = app.Settings._serialize();
		if(migrated){ app.Settings._lastSaved = null; app.Settings.save(); } // Store the migrated data once
	});
};

// What stored data can lack beside its settings (Settings.migrate), put right; true when it is to be stored again.
// The tile tree (a profile damaged, or written by something else): the dial starts with an empty one, which the sync
// then fills from the bookmarks folder, instead of failing at its first use. And this version of Quick Dial NG as the
// one that wrote it (QDCommon.WRITTEN_BY).
app.Settings._complete = function(data){
	const isAnotherVersions = data[QDCommon.WRITTEN_BY] != app.Settings.writtenBy();
	if(data.node && Array.isArray(data.node.children)) return isAnotherVersions;
	data.node = { children: [] };
	return true;
};

// Brings data stored by the original Quick Dial (versions 3 and 4: { version, settings, node }) up to the last of its
// versions, in place. It only changes `data`: Settings._read then moves the pictures out of the tile tree and saves.
// (Versions 1 and 2 kept the settings as separate storage keys, which _read doesn't ask for: such a profile starts as a new one.)
app.Settings._upgrade = function(data){
	if(data.version == 3){
		data.version = app.Settings.ORIGINAL_VERSION;
		const s = data.settings, cells = s.grid.cells;
		s.backgroundMode = QDCommon.ImageMode.stretch;
		s.grid.backIconMode = QDCommon.ImageMode.original;
		s.grid.folderIconMode = QDCommon.ImageMode.stretch;
		cells.opacity = 1;
		cells.opacityHover = 1;
		cells.borderSize = 1;
		cells.borderSizeHover = cells.borderSize;
		cells.titleHover = cells.title;
		cells.titleHeightHover = cells.titleHeight;
		cells.titleFontSizeHover = cells.titleFontSize;
		cells.titleBorderSize = 1;
		cells.titleBorderSizeHover = cells.titleBorderSize;
	}
	if(data.version == app.Settings.ORIGINAL_VERSION){ // Fields added in the original's 4.x releases
		const s = data.settings, grid = s.grid;
		if(!grid.cells.snapshotDelay) grid.cells.snapshotDelay = app.Settings.SNAPSHOT_DELAY;
		if(grid.ratioAuto == true || grid.ratioAuto == false){
			delete grid.ratioAuto;
			grid.ratioX = QDCommon.TILE_RATIO_X;
			grid.ratioY = QDCommon.TILE_RATIO_Y;
		}
		if(!grid.ratioX){
			grid.ratioX = QDCommon.TILE_RATIO_X;
			grid.ratioY = QDCommon.TILE_RATIO_Y;
		}
		if(!(s.menuShowAdd == true) && !(s.menuShowAdd == false)) s.menuShowAdd = true;
		if(!grid.openBookmarkMethod && grid.openBookmarkMethod != 0){
			grid.openBookmarkMethod = QDCommon.OpenIn.thisTab;
			grid.openFolderMethod = QDCommon.OpenIn.thisTab;
		}
		if(!s.openQuickDialInNewPage && s.openQuickDialInNewPage != false) s.openQuickDialInNewPage = true;
	}
};

// What the toolbar button opens: 'settings', 'newtab' or 'current' (0.5.0). Before, a switch chose
// between the dial in a new tab or the current tab; existing installs keep what they had.
// Returns true when `settings` changed.
app.Settings.TOOLBAR_ACTIONS = ['settings', 'newtab', 'current'];
app.Settings.migrateToolbar = function(settings){
	if(!settings) return false;
	const hasLegacySwitch = ('openQuickDialInNewPage' in settings);
	if(!app.Settings.TOOLBAR_ACTIONS.includes(settings.toolbarAction))
		settings.toolbarAction = !hasLegacySwitch ? 'settings' : settings.openQuickDialInNewPage === false ? 'current' : 'newtab';
	else if(!hasLegacySwitch) return false;
	delete settings.openQuickDialInNewPage;
	return true;
};

// The default folder and Back pictures were redrawn as SVG (0.5.1): settings that still
// point at the old PNG defaults move to the new ones; the user's own pictures stay.
// The loading picture is no longer a setting (the dial always shows its SVG spinner).
// Returns true when `settings` changed.
app.Settings.LEGACY_ICONS = { 'url(/img/back.png)': QDCommon.BACK_ICON, 'url(/img/folder.png)': QDCommon.FOLDER_ICON };
app.Settings.migrateIcons = function(settings){
	const grid = settings && settings.grid;
	if(!grid) return false;
	let changed = false;
	for(const key of ['backIcon', 'folderIcon']){
		const next = app.Settings.LEGACY_ICONS[grid[key]];
		if(next){ grid[key] = next; changed = true; }
	}
	if('loadingIcon' in grid){ delete grid.loadingIcon; changed = true; }
	return changed;
};

// Settings nothing reads any more: the start page timer (replaced by the home page override in 0.3.5), the fixed
// picture size (the original Quick Dial made pictures follow the tile proportions, see Images.pictureSize) and the
// title of the original Quick Dial 1.x (grid.title, grid.titleHeight; the tile titles are grid.cells.title...).
// Returns true when `settings` changed.
app.Settings.OBSOLETE = { '': ['startpageTimeout'], 'grid': ['title', 'titleHeight'], 'grid.cells': ['previewWidth', 'previewHeight'] }; // { level: keys }
app.Settings.dropObsolete = function(settings){
	if(!settings) return false;
	let changed = false;
	for(const [path, keys] of Object.entries(app.Settings.OBSOLETE)){
		const level = path ? QDCommon.getPath(settings, path) : settings;
		for(const key of keys){
			if(level && typeof level == 'object' && key in level){ delete level[key]; changed = true; }
		}
	}
	return changed;
};

// Behaviour settings added in later versions start at their defaults: the picture new tiles get (0.9.0;
// a value this version doesn't know is replaced too). Returns true when `settings` changed.
app.Settings.addMissing = function(settings){
	const grid = settings && settings.grid;
	if(!grid || QDCommon.isTilePicture(grid.newTilePicture)) return false;
	grid.newTilePicture = QDCommon.TilePicture.page;
	return true;
};

// Values stored outside their limits come within them, as the Settings page's Apply brings them (0.9.1 gave rows,
// columns and the style numbers upper limits): numbers by QDCommon.NUMBER_LIMITS, the style as a theme's is checked
// (QDThemes: its limits, and the Classic value for one that isn't valid at all). Otherwise Settings would count each
// such value as a change the user didn't make. This also writes every style key, so the style settings added in later
// versions (0.4.0: glass, shadows, title font...; 0.10.0: grid lines) start at their Classic values: nothing else
// fills them in. Returns true when `settings` changed.
app.Settings.limitValues = function(settings){
	if(!settings || typeof settings != 'object') return false;
	const withoutPictures = () => JSON.stringify(settings, (key, value) => app.Settings.PICTURE_KEYS.has(key) ? undefined : value); // they can be megabytes
	const before = withoutPictures();
	let defaults = null;
	for(const path in QDCommon.NUMBER_LIMITS){
		const value = QDCommon.getPath(settings, path);
		if(value === undefined) continue; // Missing: a backup's settings get the default after this (Backup.import)
		const number = QDCommon.toNumber(value); // Text that is a number counts, as in a theme
		if(number !== null) QDCommon.setPath(settings, path, QDCommon.withinLimits(number, QDCommon.NUMBER_LIMITS[path]));
		else QDCommon.setPath(settings, path, QDCommon.getPath(defaults || (defaults = app.Settings.defaults()), path));
	}
	QDThemes.apply(settings, QDThemes.extract(settings));
	return withoutPictures() != before;
};

// The pictures picked in Settings end up in CSS text (js/grid.js). A value from a backup or from storage is kept when it
// is no picture (null), a built-in one (url(/img/...)), or a data URL of a picture with nothing in it that could end the
// CSS value; anything else, such as the address of a picture on another server, falls back to the default.
// Returns true when `settings` changed.
app.Settings.PICTURE_VALUE = /^url\((["']?)(?:data:image\/[\w.+-]+[;,][\w+/=;:,.%-]*|\/img\/[\w-]+\.(?:svg|png))\1\)$/;
app.Settings.cleanPicture = function(value, fallback){
	return value === null || (typeof value == 'string' && app.Settings.PICTURE_VALUE.test(value)) ? value : fallback;
};
app.Settings.cleanPictures = function(settings){
	if(!settings || !settings.grid) return false;
	let changed = false, defaults = null;
	for(const path of Object.values(app.Settings.PICTURES)){
		const value = QDCommon.getPath(settings, path);
		if(value === undefined) continue; // Missing: as in limitValues
		const fallback = QDCommon.getPath(defaults || (defaults = app.Settings.defaults()), path);
		const clean = app.Settings.cleanPicture(value, fallback);
		if(clean !== value){ QDCommon.setPath(settings, path, clean); changed = true; }
	}
	return changed;
};

// Brings settings written by an earlier Quick Dial NG, or by the original Quick Dial, up to date, in place: the stored
// settings at every start (Settings._read) and the settings of a backup being imported (Backup.import), so both
// always get the same steps. Each step returns true when it changed something; so does migrate.
app.Settings.MIGRATIONS = [app.Settings.dropObsolete, app.Settings.migrateToolbar, app.Settings.migrateIcons, app.Settings.cleanPictures, app.Settings.addMissing,
	app.Settings.limitValues];
app.Settings.migrate = function(settings){
	return app.Settings.MIGRATIONS.map(step => step(settings)).includes(true);
};

// Whether app.settings and app.node are the user's: false after a failed load, until the user saves settings or
// imports a backup (the defaults are in use then, and nothing is saved over what is stored)
app.Settings.holdsUserData = () => !app.Settings._loadFailed;
// app.settings and app.node are the user's now (new settings, an imported backup): saved even after a failed load
app.Settings.useUserData = function(){ delete app.Settings._loadFailed; };
// The other way, when the data that was to replace the defaults could not be stored (a failed import): what is stored stays
app.Settings.keepStoredData = function(){ app.Settings._loadFailed = true; };
app.Settings.update = function(settings){ // Save new settings: the user's own. Promise: see save
	app.settings = settings;
	app.Settings.addMissing(settings);
	app.Settings.useUserData();
	return app.Settings.save();
};
// Pictures the user picks in Settings (the background, the Back and folder icons) are data URLs of up to
// several megabytes. In app.settings they stay CSS values like the built-in ones, so the pages use them as
// before; in storage each has its own key and the stored settings hold STORED_PICTURE in its place. Saving
// a tile change then writes a few kilobytes, not the pictures again. { storage key: path in the settings }:
// picture_background, picture_backIcon, picture_folderIcon (QDCommon.PICTURE_PATHS)
app.Settings.PICTURES = Object.fromEntries(Object.entries(QDCommon.PICTURE_PATHS).map(([name, path]) => [QDCommon.settingsPictureKey(name), path]));
app.Settings.PICTURE_KEYS = new Set(Object.values(app.Settings.PICTURES).map(path => path.split('.').pop())); // their keys in the settings: backIcon...
app.Settings.STORED_PICTURE = QDCommon.KEPT_PICTURE;
app.Settings._savedPictures = {}; // { storage key: value } as stored, to write only the pictures that changed
app.Settings.isPicture = value => typeof value == 'string' && value.includes('data:'); // The user's own picture, not a built-in one
app.Settings._pictures = function(settings){ // { storage key: data URL } of the user's own pictures in `settings`
	const result = {};
	for(const key in app.Settings.PICTURES){
		const value = QDCommon.getPath(settings, app.Settings.PICTURES[key]);
		if(app.Settings.isPicture(value)) result[key] = value;
	}
	return result;
};
// Puts the stored pictures (`stored`: { storage key: data URL }) back in place of STORED_PICTURE. A picture
// that is missing falls back to the default (no background, the built-in icons). Returns { resolved, missing }:
// the keys of the pictures put back and of those replaced by the default.
app.Settings.resolvePictures = function(settings, stored){
	const resolved = [], missing = [];
	let defaults = null;
	for(const key in app.Settings.PICTURES){
		const path = app.Settings.PICTURES[key];
		if(QDCommon.getPath(settings, path) != app.Settings.STORED_PICTURE) continue;
		if(stored && app.Settings.isPicture(stored[key])){
			QDCommon.setPath(settings, path, stored[key]);
			resolved.push(key);
		} else {
			if(!defaults) defaults = app.Settings.defaults();
			QDCommon.setPath(settings, path, QDCommon.getPath(defaults, path));
			missing.push(key);
		}
	}
	return { resolved, missing };
};
// New settings from the Settings page carry QDCommon.KEPT_PICTURE for each picture the page did not change: the
// picture in use goes back in its place. Returns settings.
app.Settings.useKeptPictures = function(settings){
	for(const key in app.Settings.PICTURES){
		const path = app.Settings.PICTURES[key];
		if(QDCommon.getPath(settings, path) === QDCommon.KEPT_PICTURE) QDCommon.setPath(settings, path, QDCommon.getPath(app.settings, path));
	}
	return settings;
};
app.Settings._serialize = function(){ // Settings and node tree only: no pictures (STORED_PICTURE in their place), no transient "__" fields
	let settings = app.settings;
	const pictures = app.Settings._pictures(settings);
	if(Object.keys(pictures).length){ // A copy of the levels that hold them; app.settings keeps its pictures
		settings = Object.assign({}, settings);
		if(settings.grid) settings.grid = Object.assign({}, settings.grid);
		for(const key in pictures) QDCommon.setPath(settings, app.Settings.PICTURES[key], app.Settings.STORED_PICTURE);
	}
	const data = { version: app.Settings.DATA_VERSION, [QDCommon.WRITTEN_BY]: app.Settings.writtenBy(), settings, node: app.node };
	return JSON.stringify(data, (key, value) => key.startsWith('__') ? undefined : value);
};
// Stored with the data (QDCommon.WRITTEN_BY): the version of Quick Dial NG that wrote it. The dial reads the stored data
// itself only when this version did, so settings of an older one have been through Settings.migrate.
app.Settings.writtenBy = () => browser.runtime.getManifest().version;
app.Settings.rememberBackground = function(){ // Keep the background colour where dial pages can read it before settings load (see dialbg.js)
	if(app.Settings._loadFailed) return; // The defaults in use are not the user's colour
	app.keepForPages(app.Settings.DIAL_COLOR_KEY, app.settings && app.settings.backgroundColor || null);
};
app.Settings._saveWaiting = []; // { resolve, reject } of the callers of the save to come
// Save settings: batched (every call within SAVE_DELAY ms is one write), and skipped when nothing changed. The promise
// resolves once saved, and rejects when it could not be; the change is then written on the next save. Callers that
// don't wait on it need not handle the rejection: the failure is logged.
app.Settings.SAVE_DELAY = 100;
app.Settings.save = function(){
	if(!app.settings) return Promise.resolve();
	app.Settings.rememberBackground(); // Every settings change (settings page, import, migration) passes through here
	const promise = new Promise((resolve, reject) => app.Settings._saveWaiting.push({ resolve, reject }));
	promise.catch(() => {});
	if(!app.Settings._saveTimer) app.Settings._saveTimer = setTimeout(app.Settings._write, app.Settings.SAVE_DELAY);
	return promise;
};
app.Settings._write = function(){ // The batched save: writes what changed since the last one, then answers the waiting callers
	delete app.Settings._saveTimer;
	const waiting = app.Settings._saveWaiting;
	app.Settings._saveWaiting = [];
	const done = error => { for(const caller of waiting) if(error) caller.reject(error); else caller.resolve(); };
	if(app.Settings._loadFailed){ // Keep what is stored (see Settings.init)
		done(new Error('The stored settings could not be loaded, so nothing is saved over them.'));
		return;
	}
	const json = app.Settings._serialize();
	const pictures = app.Settings._pictures(app.settings), saved = app.Settings._savedPictures;
	const changed = {}, removed = [];
	for(const key in app.Settings.PICTURES){
		if(key in pictures){ if(pictures[key] !== saved[key]) changed[key] = pictures[key]; }
		else if(key in saved) removed.push(key);
	}
	if(json == app.Settings._lastSaved && !Object.keys(changed).length && !removed.length){
		done();
		return;
	}
	// The pictures are written together with the settings that point at them; one no longer used is removed after
	const data = Object.assign(json == app.Settings._lastSaved ? {} : JSON.parse(json), changed);
	(Object.keys(data).length ? browser.storage.local.set(data) : Promise.resolve()).then(() => removed.length ? browser.storage.local.remove(removed) : undefined).then(() => {
		app.Settings._lastSaved = json;
		app.Settings._savedPictures = pictures;
		done();
	}, e => {
		console.error('Quick Dial NG: saving the settings failed', e);
		done(e || new Error('Saving the settings failed'));
	});
};

app.Themes = { list: [] }; // The user's own themes ({ name, description, style }); built-in ones live in themes.js
/** Stores the user's own themes (cleaned) and uses them. Rejects when storage refuses them: the list in use stays the
 * one stored, and the Settings page says the change was not saved. @param {object[]} list @returns {Promise<object[]>} */
app.Themes.save = function(list){
	const before = app.Themes.list, saved = QDThemes.cleanList(list);
	app.Themes.list = saved;
	return (saved.length ? browser.storage.local.set({ themes: saved }) : browser.storage.local.remove('themes')).then(() => saved, e => {
		console.error('Quick Dial NG: saving the themes failed', e);
		if(app.Themes.list === saved) app.Themes.list = before; // Not saved again meanwhile
		throw e;
	});
};
