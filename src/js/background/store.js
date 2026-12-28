// Quick Dial NG — background page: what browser.storage holds of the settings and the tile tree, and the user's own
// themes. Storage keys: version, writtenBy, settings, node, themes, and the pictures picked in Settings (picture_*, see
// Store.PICTURES). Tile pictures are app.Images' (images.js). What the settings are, and how older ones are brought up
// to date, is app.Settings' (settings.js).
app.Store = {};

app.Store.LOAD_RETRIES = 2; // More attempts when the stored data can't be read, LOAD_RETRY_DELAY ms apart
app.Store.LOAD_RETRY_DELAY = 1000;

// Loads settings and tiles. The promise always resolves, so the dial pages waiting on app.ready never hang:
// when the stored data can't be read even after a few attempts, the defaults are used, and nothing is saved
// automatically (that would replace the user's data) until the user saves settings or imports a backup.
app.Store.load = function(){
	return app.Store._load(app.Store.LOAD_RETRIES);
};
app.Store._load = function(retries){ // Promise: resolves once app.settings and app.rootFolder are set
	return app.Store._read().catch(e => {
		if(retries > 0){
			return new Promise(resolve => setTimeout(resolve, app.Store.LOAD_RETRY_DELAY)).then(() => app.Store._load(retries - 1));
		}
		console.error('Quick Dial NG: the stored settings could not be loaded; the defaults are used and not saved', e);
		app.Store._loadFailed = true;
		app.use(app.Settings.defaults(), { children: [] });
	});
};
app.Store._read = function(){
	const pictureKeys = Object.keys(app.Store.PICTURES); // Read with the settings: the dial needs them for its first paint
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
		app.Settings.upgrade(data);
		const isCompleted = app.Store._complete(data);
		app.use(data.settings, data.node);
		const { resolved, missing } = app.Store.resolvePictures(app.settings, stored);
		app.Store._savedPictures = {}; // What storage holds, so the next save writes or removes only what differs
		for(const key in stored) app.Store._savedPictures[key] = resolved.includes(key) ? stored[key] : null;
		const inline = app.Store._pictures(app.settings);
		let migrated = Object.keys(inline).some(key => !resolved.includes(key)) // Pictures still inside the stored settings (before 0.5.1) move to their own keys,
			|| Object.keys(stored).some(key => !resolved.includes(key)) // a stored picture nothing points at is removed,
			|| missing.length > 0 // the default replaces a picture that is gone,
			|| isCompleted; // and so is data that lacked its tile tree, or that another version wrote
		if(missing.length) console.warn('Quick Dial NG: pictures missing from storage, the defaults are used: ' + missing.join(', '));
		if(app.Settings.migrate(app.settings)) migrated = true; // Style settings added in later versions start at their Classic values too (limitValues)
		const isOriginalData = data.version == app.Settings.ORIGINAL_VERSION;
		if(isOriginalData || isNewProfile){ // Stored in the current layout before the load is done
			// The original Quick Dial's data: its pictures first move out of the tile tree into their own keys (WebP)
			const picturesMoved = !isOriginalData ? Promise.resolve() : app.Images.extractFromTree(app.rootFolder)
				.catch(e => console.error('Quick Dial NG: moving the pictures out of the tile tree failed', e));
			return picturesMoved.then(() => app.Store.save().catch(() => {})); // A failed save is not a failed load: it is logged, and tried again on the next save
		}
		app.Store._lastSaved = app.Store._serialize();
		if(migrated){ app.Store._lastSaved = null; app.Store.save(); } // Store the migrated data once
	});
};

// What stored data can lack beside its settings (Settings.migrate), put right; true when it is to be stored again.
// The tile tree (a profile damaged, or written by something else): the dial starts with an empty one, which the sync
// then fills from the bookmarks folder, instead of failing at its first use. And this version of Quick Dial NG as the
// one that wrote it (QDCommon.WRITTEN_BY).
app.Store._complete = function(data){
	const isAnotherVersions = data[QDCommon.WRITTEN_BY] != app.Store.writtenBy();
	if(data.node && Array.isArray(data.node.children)) return isAnotherVersions;
	data.node = { children: [] };
	return true;
};

// Whether app.settings and app.rootFolder are the user's: false after a failed load, until the user saves settings or
// imports a backup (the defaults are in use then, and nothing is saved over what is stored)
app.Store.holdsUserData = () => !app.Store._loadFailed;
// app.settings and app.rootFolder are the user's now (new settings, an imported backup): saved even after a failed load
app.Store.useUserData = function(){ delete app.Store._loadFailed; };
// The other way, when the data that was to replace the defaults could not be stored (a failed import): what is stored stays
app.Store.keepStoredData = function(){ app.Store._loadFailed = true; };
// Pictures the user picks in Settings (the background, the Back and folder icons) are data URLs of up to
// several megabytes. In app.settings they stay CSS values like the built-in ones, so the pages use them as
// before; in storage each has its own key and the stored settings hold STORED_PICTURE in its place. Saving
// a tile change then writes a few kilobytes, not the pictures again. { storage key: path in the settings }:
// picture_background, picture_backIcon, picture_folderIcon (QDCommon.PICTURE_PATHS)
app.Store.PICTURES = Object.fromEntries(Object.entries(QDCommon.PICTURE_PATHS).map(([name, path]) => [QDCommon.settingsPictureKey(name), path]));
app.Store.STORED_PICTURE = QDCommon.KEPT_PICTURE;
app.Store._savedPictures = {}; // { storage key: value } as stored, to write only the pictures that changed
app.Store._pictures = function(settings){ // { storage key: data URL } of the user's own pictures in `settings`
	const result = {};
	for(const key in app.Store.PICTURES){
		const value = QDCommon.getPath(settings, app.Store.PICTURES[key]);
		if(app.Settings.isPicture(value)) result[key] = value;
	}
	return result;
};
// Puts the stored pictures (`stored`: { storage key: data URL }) back in place of STORED_PICTURE. A picture
// that is missing falls back to the default (no background, the built-in icons). Returns { resolved, missing }:
// the keys of the pictures put back and of those replaced by the default.
app.Store.resolvePictures = function(settings, stored){
	const resolved = [], missing = [];
	let defaults = null;
	for(const key in app.Store.PICTURES){
		const path = app.Store.PICTURES[key];
		if(QDCommon.getPath(settings, path) != app.Store.STORED_PICTURE) continue;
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
app.Store._serialize = function(){ // Settings and tile tree only: no pictures (STORED_PICTURE in their place), no transient "__" fields
	let settings = app.settings;
	const pictures = app.Store._pictures(settings);
	if(Object.keys(pictures).length){ // A copy of the levels that hold them; app.settings keeps its pictures
		settings = Object.assign({}, settings);
		if(settings.grid) settings.grid = Object.assign({}, settings.grid);
		for(const key in pictures) QDCommon.setPath(settings, app.Store.PICTURES[key], app.Store.STORED_PICTURE);
	}
	const data = { version: app.Settings.DATA_VERSION, [QDCommon.WRITTEN_BY]: app.Store.writtenBy(), settings, node: app.rootFolder };
	return JSON.stringify(data, (key, value) => key.startsWith('__') ? undefined : value);
};
// Stored with the data (QDCommon.WRITTEN_BY): the version of Quick Dial NG that wrote it. The dial reads the stored data
// itself only when this version did, so settings of an older one have been through Settings.migrate.
app.Store.writtenBy = () => browser.runtime.getManifest().version;
app.Store._saveWaiting = []; // { resolve, reject } of the callers of the save to come
// Save settings: batched (every call within SAVE_DELAY ms is one write), and skipped when nothing changed. The promise
// resolves once saved, and rejects when it could not be; the change is then written on the next save. Callers that
// don't wait on it need not handle the rejection: the failure is logged.
app.Store.SAVE_DELAY = 100;
app.Store.save = function(){
	if(!app.settings) return Promise.resolve();
	app.Settings.rememberBackground(); // Every settings change (settings page, import, migration) passes through here
	const promise = new Promise((resolve, reject) => app.Store._saveWaiting.push({ resolve, reject }));
	promise.catch(() => {});
	if(!app.Store._saveTimer) app.Store._saveTimer = setTimeout(app.Store._write, app.Store.SAVE_DELAY);
	return promise;
};
app.Store._write = function(){ // The batched save: writes what changed since the last one, then answers the waiting callers
	delete app.Store._saveTimer;
	const waiting = app.Store._saveWaiting;
	app.Store._saveWaiting = [];
	const done = error => { for(const caller of waiting) if(error) caller.reject(error); else caller.resolve(); };
	if(app.Store._loadFailed){ // Keep what is stored (see Store.load)
		done(new Error('The stored settings could not be loaded, so nothing is saved over them.'));
		return;
	}
	const json = app.Store._serialize();
	const pictures = app.Store._pictures(app.settings), saved = app.Store._savedPictures;
	const changed = {}, removed = [];
	for(const key in app.Store.PICTURES){
		if(key in pictures){ if(pictures[key] !== saved[key]) changed[key] = pictures[key]; }
		else if(key in saved) removed.push(key);
	}
	if(json == app.Store._lastSaved && !Object.keys(changed).length && !removed.length){
		done();
		return;
	}
	// The pictures are written together with the settings that point at them; one no longer used is removed after
	const data = Object.assign(json == app.Store._lastSaved ? {} : JSON.parse(json), changed);
	(Object.keys(data).length ? browser.storage.local.set(data) : Promise.resolve()).then(() => removed.length ? browser.storage.local.remove(removed) : undefined).then(() => {
		app.Store._lastSaved = json;
		app.Store._savedPictures = pictures;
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
