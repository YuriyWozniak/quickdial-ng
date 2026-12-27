// Quick Dial NG — background page: the settings. Their defaults, the steps that bring older ones up to date (and the
// original Quick Dial's data), and new ones from the Settings page. Reading and writing them is app.Store's (store.js).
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

// Brings data stored by the original Quick Dial (versions 3 and 4: { version, settings, node }) up to the last of its
// versions, in place. It only changes `data`: Store._read then moves the pictures out of the tile tree and saves.
// (Versions 1 and 2 kept the settings as separate storage keys, which _read doesn't ask for: such a profile starts as a new one.)
app.Settings.upgrade = function(data){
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
	for(const path of app.Settings.PICTURE_PATHS){
		const value = QDCommon.getPath(settings, path);
		if(value === undefined) continue; // Missing: as in limitValues
		const fallback = QDCommon.getPath(defaults || (defaults = app.Settings.defaults()), path);
		const clean = app.Settings.cleanPicture(value, fallback);
		if(clean !== value){ QDCommon.setPath(settings, path, clean); changed = true; }
	}
	return changed;
};

// Brings settings written by an earlier Quick Dial NG, or by the original Quick Dial, up to date, in place: the stored
// settings at every start (Store._read) and the settings of a backup being imported (Backup.import), so both
// always get the same steps. Each step returns true when it changed something; so does migrate.
app.Settings.MIGRATIONS = [app.Settings.dropObsolete, app.Settings.migrateToolbar, app.Settings.migrateIcons, app.Settings.cleanPictures, app.Settings.addMissing,
	app.Settings.limitValues];
app.Settings.migrate = function(settings){
	return app.Settings.MIGRATIONS.map(step => step(settings)).includes(true);
};

app.Settings.update = function(settings){ // Save new settings: the user's own. Promise: see save
	app.use(settings);
	app.Settings.addMissing(settings);
	app.Store.useUserData();
	return app.Store.save();
};
// The pictures the user picks in Settings (the background, the Back and folder icons): where they are in the settings,
// and their keys there (backIcon...). How they are stored: Store.PICTURES.
app.Settings.PICTURE_PATHS = Object.values(QDCommon.PICTURE_PATHS);
app.Settings.PICTURE_KEYS = new Set(app.Settings.PICTURE_PATHS.map(path => path.split('.').pop()));
app.Settings.isPicture = value => typeof value == 'string' && value.includes('data:'); // The user's own picture, not a built-in one
// New settings from the Settings page carry QDCommon.KEPT_PICTURE for each picture the page did not change: the
// picture in use goes back in its place. Returns settings.
app.Settings.useKeptPictures = function(settings){
	for(const path of app.Settings.PICTURE_PATHS){
		if(QDCommon.getPath(settings, path) === QDCommon.KEPT_PICTURE) QDCommon.setPath(settings, path, QDCommon.getPath(app.settings, path));
	}
	return settings;
};
app.Settings.rememberBackground = function(){ // Keep the background colour where dial pages can read it before settings load (see dialbg.js)
	if(!app.Store.holdsUserData()) return; // The defaults in use are not the user's colour
	app.Platform.keepForPages(app.Settings.DIAL_COLOR_KEY, app.settings && app.settings.backgroundColor || null);
};
