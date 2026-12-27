// app.Settings and app.Themes (js/background/settings.js): defaults, upgrades of data stored by older
// versions (the original Quick Dial's versions 3 and 4), the toolbar setting (0.5.0), loading and saving.
//
// Each test loads the background scripts into a fresh sandbox (./load.js loadBackground: everything but
// main.js, so nothing starts by itself) with a fake browser API: browser.store is storage.local, and
// browser.calls lists the writes, so "writes nothing" is a check of browser.calls. Saving is batched
// (shortened to a few ms in load.js): settle() waits for it.
// Related: the same upgrades through real restarts are integration tests (integration/startup.js).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadBackground, plain, settle } = require('./load');

// The node types of the tile tree (QDCommon.NodeType)
const NodeType = { bookmark: 2 };
// What Settings.init stores as the current data version
const DATA_VERSION = 5;
// The last data version of the original Quick Dial (app.Settings.ORIGINAL_VERSION)
const ORIGINAL_VERSION = 4;
const init = sandbox => sandbox.app.Settings.init();
// A second background page started on a copy of the first one's storage, as after a restart
async function restartedFrom(sandbox) {
	const restarted = loadBackground();
	Object.assign(restarted.browser.store, plain(sandbox.browser.store));
	await init(restarted);
	await settle();
	return restarted;
}

test('defaults: layout of a new install with the Classic look', () => {
	const sandbox = loadBackground(), defaults = sandbox.app.Settings.defaults(), grid = defaults.grid;
	assert.equal(defaults.toolbarAction, 'settings');
	assert.deepEqual([grid.rows, grid.columns, grid.ratioX, grid.ratioY, grid.root], [4, 5, 4, 3, 'Quick Dial']);
	assert.ok(sandbox.QDThemes.equal(sandbox.QDThemes.extract(defaults), sandbox.QDThemes.CLASSIC));
	assert.notEqual(sandbox.app.Settings.defaults(), defaults, 'a new object each time');
});

test('migrateToolbar: the old new-tab switch becomes toolbarAction', () => {
	const sandbox = loadBackground();
	// [whether it changed something, toolbarAction afterwards, whether the old switch is still there]
	const migrated = settings => [sandbox.app.Settings.migrateToolbar(settings), settings.toolbarAction, 'openQuickDialInNewPage' in settings];
	assert.deepEqual(migrated({}), [true, 'settings', false]);
	assert.deepEqual(migrated({ openQuickDialInNewPage: false }), [true, 'current', false]);
	assert.deepEqual(migrated({ openQuickDialInNewPage: true }), [true, 'newtab', false]);
	assert.deepEqual(migrated({ toolbarAction: 'bogus', openQuickDialInNewPage: true }), [true, 'newtab', false]);
	assert.deepEqual(migrated({ toolbarAction: 'current', openQuickDialInNewPage: true }), [true, 'current', false]);
	assert.deepEqual(migrated({ toolbarAction: 'current' }), [false, 'current', false]);
	assert.equal(sandbox.app.Settings.migrateToolbar(null), false);
});

test('migrateIcons: the old loading picture setting goes (the spinner is built in)', () => {
	const sandbox = loadBackground(), settings = { grid: { backIcon: 'url(/img/back.svg)', loadingIcon: 'url(/img/throbber.gif)' } };
	assert.equal(sandbox.app.Settings.migrateIcons(settings), true);
	assert.deepEqual(plain(settings.grid), { backIcon: 'url(/img/back.svg)' });
	assert.equal('loadingIcon' in sandbox.app.Settings.defaults().grid, false);
});

test('migrateIcons: the old PNG folder and Back defaults become the SVG ones, own pictures stay', () => {
	const sandbox = loadBackground();
	// [whether it changed something, the Back icon, the folder icon]
	const migrated = grid => { const settings = { grid }; return [sandbox.app.Settings.migrateIcons(settings), settings.grid.backIcon, settings.grid.folderIcon]; };
	assert.deepEqual(migrated({ backIcon: 'url(/img/back.png)', folderIcon: 'url(/img/folder.png)' }), [true, 'url(/img/back.svg)', 'url(/img/folder.svg)']);
	assert.deepEqual(migrated({ backIcon: 'url(data:image/png;base64,AA==)', folderIcon: 'url(/img/folder.png)' }), [true, 'url(data:image/png;base64,AA==)', 'url(/img/folder.svg)']);
	assert.deepEqual(migrated({ backIcon: 'url(/img/back.svg)', folderIcon: 'url(/img/folder.svg)' }), [false, 'url(/img/back.svg)', 'url(/img/folder.svg)']);
	assert.equal(sandbox.app.Settings.migrateIcons(null), false);
	assert.equal(sandbox.app.Settings.migrateIcons({}), false);
});

test('dropObsolete: the start page timer, the fixed picture size and the Quick Dial 1.x title go; nothing else', () => {
	const sandbox = loadBackground();
	const settings = { startpageTimeout: 500, toolbarAction: 'newtab', grid: { rows: 2, title: true, titleHeight: 20,
		cells: { previewWidth: 1200, previewHeight: 710, snapshotDelay: 500, title: true, titleHeight: 16 } } };
	assert.equal(sandbox.app.Settings.dropObsolete(settings), true);
	assert.deepEqual(plain(settings), { toolbarAction: 'newtab', grid: { rows: 2, cells: { snapshotDelay: 500, title: true, titleHeight: 16 } } }, 'the tile titles stay');
	assert.equal(sandbox.app.Settings.dropObsolete(settings), false, 'nothing left to drop');
	assert.equal(sandbox.app.Settings.dropObsolete({ grid: {} }), false);
	assert.equal(sandbox.app.Settings.dropObsolete(null), false);
	assert.equal('previewWidth' in sandbox.app.Settings.defaults().grid.cells, false, 'not in new installs');
});

test('addMissing: what new tiles get starts as a screenshot; a value this version doesn\'t know is replaced', () => {
	const sandbox = loadBackground(), TilePicture = sandbox.QDCommon.TilePicture;
	// [whether it changed something, grid.newTilePicture afterwards]
	const completed = grid => { const settings = { grid }; return [sandbox.app.Settings.addMissing(settings), settings.grid.newTilePicture]; };
	assert.deepEqual(completed({}), [true, TilePicture.page]);
	assert.deepEqual(completed({ newTilePicture: 7 }), [true, TilePicture.page]);
	assert.deepEqual(completed({ newTilePicture: '1' }), [true, TilePicture.page], 'a number, not text');
	assert.deepEqual(completed({ newTilePicture: TilePicture.siteIconOrPage }), [false, TilePicture.siteIconOrPage]);
	assert.equal(sandbox.app.Settings.addMissing(null), false);
	assert.equal(sandbox.app.Settings.defaults().grid.newTilePicture, TilePicture.page, 'a new install');
});

test('_upgrade: version 3 data reaches version 4 in place, and nothing is written or put in use yet', () => {
	const sandbox = loadBackground();
	const version3 = { version: 3, node: { children: [{ id: 'a', type: NodeType.bookmark }] }, settings: { backgroundColor: '#000000',
		grid: { rows: 2, columns: 3, cells: { title: true, titleHeight: 20, titleFontSize: 11 } } } };
	sandbox.app.Settings._upgrade(version3);
	const upgraded = plain(version3), grid = upgraded.settings.grid, cells = grid.cells;
	assert.equal(upgraded.version, ORIGINAL_VERSION);
	assert.deepEqual(upgraded.node, { children: [{ id: 'a', type: NodeType.bookmark }] }, 'the tiles as they were');
	assert.deepEqual([upgraded.settings.backgroundMode, grid.backIconMode, grid.folderIconMode, grid.ratioX, grid.ratioY, cells.snapshotDelay], [0, 3, 0, 4, 3, 2000]);
	assert.deepEqual([cells.titleHover, cells.titleHeightHover, cells.titleFontSizeHover, cells.opacity, cells.borderSize], [true, 20, 11, 1, 1]);
	assert.deepEqual([upgraded.settings.menuShowAdd, upgraded.settings.openQuickDialInNewPage, grid.openBookmarkMethod], [true, true, 0]);
	assert.deepEqual(sandbox.browser.calls, [], 'nothing written');
	assert.equal(sandbox.app.settings, undefined, 'nothing in use: Settings._read does that');
});

test('init: version 3 data is upgraded, brought up to date and stored at the current version, in one write', async () => {
	const sandbox = loadBackground();
	Object.assign(sandbox.browser.store, { version: 3, node: { children: [{ id: 'a', type: NodeType.bookmark, title: 'A', url: 'https://a.example/' }] },
		settings: { backgroundColor: '#000000', grid: { rows: 2, columns: 3, root: 'Quick Dial', backIcon: 'url(/img/back.png)', cells: { title: true, titleHeight: 20, titleFontSize: 11 } } } });
	await init(sandbox);
	await settle();
	const store = sandbox.browser.store;
	assert.deepEqual([store.version, store.settings.grid.rows, store.settings.grid.backIcon, store.settings.toolbarAction, 'openQuickDialInNewPage' in store.settings],
		[DATA_VERSION, 2, 'url(/img/back.svg)', 'newtab', false], 'the user\'s layout kept; the toolbar button still opens the dial in a new tab, as the original did');
	assert.deepEqual(plain(store.node.children.map(tile => tile.id)), ['a']);
	assert.deepEqual(sandbox.browser.calls.map(call => call[0]), ['set']);
});

test('migrate: every step runs (the same for the stored settings and an imported backup); nothing is left to do afterwards', () => {
	const sandbox = loadBackground(), { Settings } = sandbox.app, TilePicture = sandbox.QDCommon.TilePicture;
	const settings = { startpageTimeout: 500, openQuickDialInNewPage: false, grid: { root: 'Quick Dial', backIcon: 'url(/img/back.png)', loadingIcon: 'url(/img/throbber.gif)', cells: { previewWidth: 1200 } } };
	// What each step leaves: the timer and the fixed size dropped, the toolbar switch as toolbarAction, the SVG Back icon, what new tiles get
	const migrated = () => ['startpageTimeout' in settings, 'previewWidth' in settings.grid.cells, settings.toolbarAction, 'openQuickDialInNewPage' in settings,
		settings.grid.backIcon, 'loadingIcon' in settings.grid, settings.grid.newTilePicture];
	const upToDate = [false, false, 'current', false, 'url(/img/back.svg)', false, TilePicture.page];
	assert.equal(Settings.migrate(settings), true);
	assert.deepEqual(migrated(), upToDate);
	assert.equal(Settings.migrate(settings), false, 'nothing left to do');
	assert.equal(Settings.migrate(null), false);
});

// Settings stored beyond their limits (an earlier version had none for some), with the value each is brought to
const BEYOND_LIMITS = { 'grid.rows': [80, 50], 'grid.columns': [0, 1], 'grid.ratioX': [2.6, 3], 'grid.cells.snapshotDelay': [50, 300], 'grid.margin': [500, 200],
	'grid.cells.borderRadius': [300, 200], 'grid.cells.titleFontSize': [100, 72], 'grid.cells.opacity': [-1, 0] };

test('limitValues: values beyond their limits are brought within them, a style value that isn\'t valid takes the Classic one; the rest stays', () => {
	const sandbox = loadBackground(), { Settings } = sandbox.app, { getPath, setPath } = sandbox.QDCommon;
	const settings = Settings.defaults();
	for (const [path, [stored]] of Object.entries(BEYOND_LIMITS)) setPath(settings, path, stored);
	Object.assign(settings.grid.cells, { borderColor: 'red', titleColor: '#ABCDEF' });
	settings.grid.backIcon = 'url("data:image/webp;base64,AA==")';
	assert.equal(Settings.limitValues(settings), true);
	const limited = Object.fromEntries(Object.keys(BEYOND_LIMITS).map(path => [path, getPath(settings, path)]));
	assert.deepEqual(limited, Object.fromEntries(Object.entries(BEYOND_LIMITS).map(([path, [, within]]) => [path, within])));
	assert.deepEqual([settings.grid.cells.borderColor, settings.grid.cells.titleColor], [sandbox.QDThemes.CLASSIC.grid.cells.borderColor, '#abcdef'], 'not a colour: Classic\'s');
	assert.deepEqual([settings.grid.backIcon, settings.grid.root, settings.grid.ratioY], ['url("data:image/webp;base64,AA==")', 'Quick Dial', 3], 'the rest as it was');
	assert.equal(Settings.limitValues(settings), false, 'nothing left to do');
	assert.equal(Settings.limitValues(Settings.defaults()), false, 'the defaults are within their limits');
	assert.equal(Settings.limitValues(null), false);
});

test('limitValues: a number stored as text counts; anything else that is no number takes the default', () => {
	const { Settings } = loadBackground().app;
	const settings = Settings.defaults();
	Object.assign(settings.grid, { rows: '100000', columns: ' 6 ', ratioX: 'wide', ratioY: true });
	settings.grid.cells.snapshotDelay = null;
	assert.equal(Settings.limitValues(settings), true);
	assert.deepEqual([settings.grid.rows, settings.grid.columns, settings.grid.ratioX, settings.grid.ratioY, settings.grid.cells.snapshotDelay], [50, 6, 4, 3, 2000]);
	delete settings.grid.rows;
	assert.equal(Settings.limitValues(settings), false, 'a missing one is left to the defaults that fill in later (Backup.import)');
});

test('cleanPictures: a picture setting is no picture, a built-in one or a picture\'s data URL; anything else gets the default', () => {
	const { Settings } = loadBackground().app;
	const settings = Settings.defaults(), grid = settings.grid;
	settings.backgroundImage = 'url(https://tracker.example/pixel.png)';
	grid.backIcon = 'url("data:image/png;base64,AA==") } body { display: none';
	grid.folderIcon = 42;
	assert.equal(Settings.cleanPictures(settings), true);
	assert.deepEqual([settings.backgroundImage, grid.backIcon, grid.folderIcon], [null, 'url(/img/back.svg)', 'url(/img/folder.svg)']);
	for (const kept of ['url(data:image/png;base64,QkFDSw==)', 'url("data:image/webp;base64,AA==")', 'url(\'data:image/svg+xml;base64,PHN2Zz4=\')', 'url(/img/back.png)']) {
		grid.backIcon = kept;
		assert.equal(Settings.cleanPictures(settings), false, kept);
	}
	for (const refused of ['url("data:text/html;base64,AA==")', 'url("data:image/png;base64,AA==)', 'url("data:image/png,a)b")', 'url(/img/../x.png)', 'url(javascript:x)', '1']) {
		grid.backIcon = refused;
		assert.equal(Settings.cleanPictures(settings), true, refused);
		assert.equal(grid.backIcon, 'url(/img/back.svg)');
	}
	assert.ok(Settings.MIGRATIONS.includes(Settings.cleanPictures), 'a step of every start and import');
});

test('init: values beyond their limits are stored within them once', async () => {
	const sandbox = loadBackground(), { setPath } = sandbox.QDCommon;
	await init(sandbox);
	await settle();
	for (const [path, [stored]] of Object.entries(BEYOND_LIMITS)) setPath(sandbox.browser.store.settings, path, stored);
	const restarted = await restartedFrom(sandbox);
	assert.deepEqual([restarted.app.settings.grid.rows, restarted.browser.store.settings.grid.rows], [50, 50], 'in use and stored');
	assert.equal(restarted.browser.calls.filter(([call, keys]) => call === 'set' && keys.includes('settings')).length, 1, 'stored once');
	const restartedAgain = await restartedFrom(restarted);
	assert.deepEqual(restartedAgain.browser.calls, [], 'nothing left to bring within the limits');
});

test('_upgrade: version 4 fields of the original 4.x releases', () => {
	const sandbox = loadBackground();
	const version4 = { version: ORIGINAL_VERSION, node: {}, settings: { menuShowAdd: false, openQuickDialInNewPage: false,
		grid: { ratioAuto: true, ratioX: 16, ratioY: 9, openBookmarkMethod: 1, cells: { snapshotDelay: 500 } } } };
	sandbox.app.Settings._upgrade(version4);
	const upgraded = plain(version4);
	const settings = upgraded.settings, grid = settings.grid;
	assert.deepEqual([grid.ratioX, grid.ratioY, 'ratioAuto' in grid], [4, 3, false], 'automatic ratio: back to 4:3');
	assert.deepEqual([settings.menuShowAdd, settings.openQuickDialInNewPage, grid.openBookmarkMethod, grid.cells.snapshotDelay], [false, false, 1, 500], 'set values are kept');
});

test('init on an empty profile saves the defaults once', async () => {
	const sandbox = loadBackground();
	await init(sandbox);
	const store = sandbox.browser.store;
	assert.equal(store.version, DATA_VERSION);
	assert.equal(store.settings.toolbarAction, 'settings');
	assert.ok(!('openQuickDialInNewPage' in store.settings));
	assert.deepEqual(plain(store.node), { children: [] });
	assert.equal(sandbox.browser.calls.filter(call => call[0] === 'set').length, 1);
	assert.equal(sandbox.localStorage.getItem('dialBackgroundColor'), '#3c4048', 'the colour the dial paints before settings load');
});

test('init: obsolete fields are dropped and saved once; nothing else is written', async () => {
	const sandbox = loadBackground();
	const settings = sandbox.app.Settings.defaults();
	settings.startpageTimeout = 500;
	Object.assign(settings.grid.cells, { previewWidth: 1200, previewHeight: 710 }); // the fixed picture size of older versions
	delete settings.grid.cells.hoverEffect; // a 0.4.0 key an older version didn't have
	Object.assign(sandbox.browser.store, { version: DATA_VERSION, settings, node: { children: [] }, themes: [{ name: 'Mine', style: {} }, { name: 'Classic', style: {} }] });
	await init(sandbox);
	await settle();
	const storedCells = sandbox.browser.store.settings.grid.cells;
	assert.ok(!('startpageTimeout' in sandbox.app.settings) && !('startpageTimeout' in sandbox.browser.store.settings));
	assert.ok(!('previewWidth' in storedCells) && !('previewHeight' in storedCells));
	assert.equal(sandbox.app.settings.grid.cells.hoverEffect, 0);
	assert.deepEqual(plain(sandbox.app.Themes.list.map(theme => theme.name)), ['Mine']);
	const restarted = await restartedFrom(sandbox);
	assert.equal(restarted.browser.calls.length, 0, 'the next start writes nothing');
});

test('save is batched, skipped when nothing changed, and leaves out "__" fields', async () => {
	const sandbox = loadBackground();
	await init(sandbox);
	await settle();
	sandbox.browser.calls.length = 0;
	sandbox.app.node.children.push({ id: 'x', type: NodeType.bookmark, __isLoading: true });
	let saved = 0;
	sandbox.app.Settings.save().then(() => saved++);
	sandbox.app.Settings.save().then(() => saved++);
	await settle();
	assert.equal(saved, 2);
	assert.equal(sandbox.browser.calls.length, 1, 'one write for both');
	assert.deepEqual(plain(sandbox.browser.store.node.children), [{ id: 'x', type: NodeType.bookmark }]);
	sandbox.app.Settings.save();
	await settle();
	assert.equal(sandbox.browser.calls.length, 1, 'unchanged: not written again');
	sandbox.app.Settings.update(Object.assign(plain(sandbox.app.settings), { backgroundColor: null }));
	await settle();
	assert.equal(sandbox.localStorage.getItem('dialBackgroundColor'), null, 'no colour: nothing remembered');
});

// The sandbox's console, without the expected error messages of the tests below
const silenceConsole = sandbox => { sandbox.console = { log() {}, warn() {}, error() {} }; };
// A promise's rejection reason, or null if it resolved
const rejectionOf = promise => promise.then(() => null, error => error);

test('init: a read of the stored data that fails is tried again', async () => {
	const sandbox = loadBackground(), workingGet = sandbox.browser.storage.local.get;
	silenceConsole(sandbox);
	sandbox.app.Settings.LOAD_RETRY_DELAY = 0;
	Object.assign(sandbox.browser.store, { version: DATA_VERSION, settings: Object.assign(sandbox.app.Settings.defaults(), { backgroundColor: '#123456' }),
		node: { children: [{ id: 'a', type: NodeType.bookmark }] } });
	let reads = 0;
	sandbox.browser.storage.local.get = keys => ++reads == 1 ? Promise.reject(new Error('busy')) : workingGet(keys);
	await init(sandbox);
	assert.equal(reads, 2);
	assert.equal(sandbox.app.settings.backgroundColor, '#123456');
	assert.deepEqual(plain(sandbox.app.node), { children: [{ id: 'a', type: NodeType.bookmark }] });
});

test('init: stored data that can\'t be read at all: the defaults are used and nothing is saved over it until the user saves', async () => {
	const sandbox = loadBackground();
	silenceConsole(sandbox);
	sandbox.app.Settings.LOAD_RETRY_DELAY = 0;
	let reads = 0;
	sandbox.browser.storage.local.get = () => { reads++; return Promise.reject(new Error('corrupt')); };
	await init(sandbox); // resolves: the dial pages waiting on app.ready don't hang
	assert.equal(reads, 1 + sandbox.app.Settings.LOAD_RETRIES);
	assert.equal(sandbox.app.settings.toolbarAction, 'settings');
	assert.deepEqual(plain(sandbox.app.node), { children: [] });
	sandbox.app.node.children.push({ id: 'x', type: NodeType.bookmark }); // e.g. synced from the bookmarks
	const error = await rejectionOf(sandbox.app.Settings.save());
	assert.ok(error && error.message, 'the promise rejects with the reason');
	assert.equal(sandbox.browser.calls.filter(call => call[0] === 'set').length, 0, 'nothing written');
	assert.equal(sandbox.localStorage.getItem('dialBackgroundColor'), null, 'the default colour is not remembered as the user\'s');
	await sandbox.app.Settings.update(Object.assign(plain(sandbox.app.settings), { backgroundColor: '#000000' }));
	assert.equal(sandbox.browser.store.settings.backgroundColor, '#000000', 'settings the user saves are written');
});

test('save: a failed write rejects with the error, and is written on the next save', async () => {
	const sandbox = loadBackground();
	silenceConsole(sandbox);
	await init(sandbox);
	await settle();
	const workingSet = sandbox.browser.storage.local.set;
	sandbox.browser.storage.local.set = () => Promise.reject(new Error('disk full'));
	sandbox.app.node.children.push({ id: 'x', type: NodeType.bookmark });
	const error = await rejectionOf(sandbox.app.Settings.save());
	assert.equal(error && error.message, 'disk full');
	sandbox.browser.storage.local.set = workingSet;
	await sandbox.app.Settings.save();
	assert.deepEqual(plain(sandbox.browser.store.node.children), [{ id: 'x', type: NodeType.bookmark }]);
});

test('new settings from the Settings page are answered once they are stored; a write that fails rejects, and they are in use all the same', async () => {
	const sandbox = loadBackground(), { app } = sandbox;
	silenceConsole(sandbox);
	await init(sandbox);
	await settle();
	app.Language.apply = () => new Promise(() => {}); // what follows new settings (the pages, the menus) is not this test's
	const withRows = rows => { const settings = plain(app.settings); settings.grid.rows = rows; return settings; };
	const ROWS = 7, ROWS_NOT_STORED = 8;
	const answer = app.Messages._setSettings(withRows(ROWS));
	assert.notEqual(sandbox.browser.store.settings.grid.rows, ROWS, 'not stored yet');
	assert.equal(await answer, true, 'the answer is true, not the settings again');
	assert.equal(app.settings.grid.rows, ROWS);
	assert.equal(sandbox.browser.store.settings.grid.rows, ROWS, 'stored by the time it answers');
	sandbox.browser.storage.local.set = () => Promise.reject(new Error('disk full'));
	const error = await rejectionOf(app.Messages._setSettings(withRows(ROWS_NOT_STORED)));
	assert.equal(error && error.message, 'disk full');
	assert.deepEqual([app.settings.grid.rows, sandbox.browser.store.settings.grid.rows], [ROWS_NOT_STORED, ROWS], 'in use, not stored');
});

// ----- pictures picked in Settings: their own storage keys -----
const BACKGROUND_PICTURE = 'url(data:image/png;base64,QkFDSw==)', ICON_PICTURE = 'url(data:image/png;base64,SUNPTg==)', NEW_BACKGROUND_PICTURE = 'url(data:image/png;base64,TkVX)';
// The keys settings and tiles are written under together
const SETTINGS_AND_TILES = ['version', 'writtenBy', 'settings', 'node'];
const OLDER_APP_VERSION = '0.0.0-older'; // Not the version the fake manifest gives
// The writes to storage (set and remove calls) since browser.calls was emptied
const storageWrites = sandbox => sandbox.browser.calls.filter(call => call[0] === 'set' || call[0] === 'remove');

test('pictures: stored under their own keys, "1" in the stored settings; a tile change doesn\'t write them again', async () => {
	const sandbox = loadBackground();
	await init(sandbox);
	await settle();
	const settings = plain(sandbox.app.settings);
	settings.backgroundImage = BACKGROUND_PICTURE;
	settings.grid.folderIcon = ICON_PICTURE;
	await sandbox.app.Settings.update(settings);
	const store = sandbox.browser.store;
	assert.equal(store.picture_background, BACKGROUND_PICTURE);
	assert.equal(store.picture_folderIcon, ICON_PICTURE);
	assert.ok(!('picture_backIcon' in store), 'the built-in Back icon stays in the settings');
	assert.deepEqual([store.settings.backgroundImage, store.settings.grid.folderIcon, store.settings.grid.backIcon], ['1', '1', 'url(/img/back.svg)']);
	assert.equal(sandbox.app.settings.backgroundImage, BACKGROUND_PICTURE, 'the pages still get the picture itself');
	sandbox.browser.calls.length = 0;
	sandbox.app.node.children.push({ id: 'x', type: NodeType.bookmark });
	await sandbox.app.Settings.save();
	assert.deepEqual(plain(storageWrites(sandbox)), [['set', SETTINGS_AND_TILES]], 'only settings and tiles are written');
	const restarted = await restartedFrom(sandbox);
	assert.deepEqual([restarted.app.settings.backgroundImage, restarted.app.settings.grid.folderIcon], [BACKGROUND_PICTURE, ICON_PICTURE], 'the next start puts them back');
	assert.equal(restarted.browser.calls.length, 0, 'and writes nothing');
});

test('pictures: a changed one is written alone; a cleared one is removed', async () => {
	const sandbox = loadBackground();
	await init(sandbox);
	await settle();
	await sandbox.app.Settings.update(Object.assign(plain(sandbox.app.settings), { backgroundImage: BACKGROUND_PICTURE }));
	const withIcon = plain(sandbox.app.settings);
	withIcon.grid.backIcon = ICON_PICTURE;
	sandbox.browser.calls.length = 0;
	await sandbox.app.Settings.update(withIcon);
	assert.deepEqual(plain(storageWrites(sandbox)), [['set', [...SETTINGS_AND_TILES, 'picture_backIcon']]], 'the unchanged background is not written again');
	sandbox.browser.calls.length = 0;
	await sandbox.app.Settings.update(Object.assign(plain(sandbox.app.settings), { backgroundImage: NEW_BACKGROUND_PICTURE }));
	assert.deepEqual(plain(storageWrites(sandbox)), [['set', ['picture_background']]], 'a new picture alone: the settings still say "1"');
	sandbox.browser.calls.length = 0;
	const cleared = plain(sandbox.app.settings);
	cleared.backgroundImage = null;
	cleared.grid.backIcon = 'url(/img/back.svg)';
	await sandbox.app.Settings.update(cleared);
	assert.deepEqual(plain(storageWrites(sandbox)), [['set', SETTINGS_AND_TILES], ['remove', ['picture_background', 'picture_backIcon']]]);
	assert.ok(!Object.keys(sandbox.browser.store).some(key => key.startsWith('picture_')));
});

test('pictures: new settings from the Settings page keep a picture sent as kept ("1"), and write nothing for it', async () => {
	const sandbox = loadBackground(), { app } = sandbox;
	await init(sandbox);
	await settle();
	app.Language.apply = () => new Promise(() => {}); // what follows new settings (the pages, the menus) is not this test's
	await app.Settings.update(Object.assign(plain(app.settings), { backgroundImage: BACKGROUND_PICTURE }));
	const KEPT_PICTURE = '1', ROWS = 6, sent = plain(app.settings);
	sent.backgroundImage = KEPT_PICTURE;
	sent.grid.backIcon = KEPT_PICTURE;
	sent.grid.folderIcon = ICON_PICTURE;
	sent.grid.rows = ROWS;
	sandbox.browser.calls.length = 0;
	assert.equal(await app.Messages._setSettings(sent), true);
	const inUse = app.settings;
	assert.deepEqual([inUse.backgroundImage, inUse.grid.backIcon, inUse.grid.folderIcon, inUse.grid.rows], [BACKGROUND_PICTURE, 'url(/img/back.svg)', ICON_PICTURE, ROWS],
		'the pictures kept are the ones in use (the user\'s and a built-in one), the new one and the other settings are taken');
	assert.deepEqual(plain(storageWrites(sandbox)), [['set', [...SETTINGS_AND_TILES, 'picture_folderIcon']]], 'the kept background is not written again');
});

test('data stored by another version of Quick Dial NG is stored again once, with the version that has read it', async () => {
	const sandbox = loadBackground(), { app, browser } = sandbox;
	Object.assign(browser.store, { version: DATA_VERSION, writtenBy: OLDER_APP_VERSION, settings: app.Settings.defaults(), node: { children: [] } });
	await init(sandbox);
	await settle();
	assert.equal(browser.store.writtenBy, browser.runtime.getManifest().version);
	assert.deepEqual(plain(storageWrites(sandbox)), [['set', SETTINGS_AND_TILES]]);
	const restarted = await restartedFrom(sandbox);
	assert.equal(restarted.browser.calls.length, 0, 'the next start writes nothing');
});

test('stored settings without their tile tree, or with one that has no list of tiles: the dial starts with an empty tree and stores it', async () => {
	for (const storedTree of [undefined, null, {}, { children: 'none' }]) {
		const sandbox = loadBackground(), { app, browser } = sandbox;
		Object.assign(browser.store, { version: DATA_VERSION, settings: app.Settings.defaults() });
		if (storedTree !== undefined) browser.store.node = storedTree;
		await init(sandbox);
		await settle();
		assert.deepEqual(plain(app.node), { children: [] });
		assert.equal(app.GridNodes.getNodeById('any'), null, 'the tree can be searched');
		assert.deepEqual(plain(browser.store.node), { children: [] });
		assert.ok(!app.Settings._loadFailed, 'the settings themselves were read: saving stays allowed');
	}
});

test('pictures: inline in the stored settings (older versions) move to their own keys once', async () => {
	const sandbox = loadBackground();
	const settings = Object.assign(sandbox.app.Settings.defaults(), { backgroundImage: BACKGROUND_PICTURE });
	settings.grid.backIcon = ICON_PICTURE;
	Object.assign(sandbox.browser.store, { version: DATA_VERSION, settings, node: { children: [] } });
	await init(sandbox);
	await settle();
	const store = sandbox.browser.store;
	assert.deepEqual([store.settings.backgroundImage, store.settings.grid.backIcon, store.picture_background, store.picture_backIcon], ['1', '1', BACKGROUND_PICTURE, ICON_PICTURE]);
	assert.deepEqual([sandbox.app.settings.backgroundImage, sandbox.app.settings.grid.backIcon], [BACKGROUND_PICTURE, ICON_PICTURE]);
	const restarted = await restartedFrom(sandbox);
	assert.equal(restarted.browser.calls.length, 0, 'the next start writes nothing');
});

test('pictures: a missing one falls back to the default; one nothing points at is removed', async () => {
	const sandbox = loadBackground();
	silenceConsole(sandbox);
	const settings = Object.assign(sandbox.app.Settings.defaults(), { backgroundImage: '1' });
	settings.grid.folderIcon = '1';
	Object.assign(sandbox.browser.store, { version: DATA_VERSION, settings, node: { children: [] }, 'picture_backIcon': ICON_PICTURE }); // a storage key, named as in Settings.PICTURES
	await init(sandbox);
	await settle();
	const grid = sandbox.app.settings.grid;
	assert.deepEqual([sandbox.app.settings.backgroundImage, grid.folderIcon, grid.backIcon], [null, 'url(/img/folder.svg)', 'url(/img/back.svg)']);
	assert.ok(!('picture_backIcon' in sandbox.browser.store), 'the stray picture is removed');
	assert.equal(sandbox.browser.store.settings.grid.folderIcon, 'url(/img/folder.svg)');
});

test('Themes.save keeps a clean list; an empty list removes the key', async () => {
	const sandbox = loadBackground();
	const saved = await sandbox.app.Themes.save([{ name: 'A', style: { grid: { cells: { blur: 100 } } } }, { name: 'a', style: {} }]);
	assert.deepEqual(plain(saved.map(theme => theme.name)), ['A']);
	assert.equal(sandbox.browser.store.themes[0].style.grid.cells.blur, 40);
	await sandbox.app.Themes.save([]);
	assert.ok(!('themes' in sandbox.browser.store));
});

test('Themes.save rejects when storage refuses the list, and the list in use stays the one stored', async () => {
	const sandbox = loadBackground(), local = sandbox.browser.storage.local, Themes = sandbox.app.Themes;
	sandbox.console = { ...console, error: () => {} }; // the failure is logged
	await Themes.save([{ name: 'Kept', style: {} }]);
	const workingSet = local.set, workingRemove = local.remove;
	local.set = local.remove = () => Promise.reject(new Error('disk full'));
	await assert.rejects(Themes.save([{ name: 'Kept', style: {} }, { name: 'New', style: {} }]), /disk full/);
	assert.deepEqual(plain(Themes.list.map(theme => theme.name)), ['Kept'], 'a theme added');
	await assert.rejects(Themes.save([]), /disk full/);
	assert.deepEqual(plain(Themes.list.map(theme => theme.name)), ['Kept'], 'the last theme deleted');
	Object.assign(local, { set: workingSet, remove: workingRemove });
	assert.deepEqual(plain((await Themes.save([])).map(theme => theme.name)), []);
});

test('init: settings stored by an older version are brought up to date, stored once, and left alone from then on', async () => {
	const sandbox = loadBackground();
	await init(sandbox);
	await settle();
	const grid = sandbox.browser.store.settings.grid;
	Object.assign(grid, { backIcon: 'url(/img/back.png)', folderIcon: 'url(/img/folder.png)', loadingIcon: 'url(/img/throbber.gif)' }); // as before 0.5.0
	delete grid.newTilePicture; // added in 0.6.0
	const restarted = await restartedFrom(sandbox), TilePicture = restarted.QDCommon.TilePicture;
	const upToDate = { backIcon: 'url(/img/back.svg)', folderIcon: 'url(/img/folder.svg)', loadingIcon: undefined, newTilePicture: TilePicture.page };
	const picked = settings => Object.fromEntries(Object.keys(upToDate).map(key => [key, settings.grid[key]]));
	assert.deepEqual(picked(restarted.app.settings), upToDate, 'in use');
	assert.deepEqual(picked(restarted.browser.store.settings), upToDate, 'stored');
	assert.equal(restarted.browser.calls.filter(([call, keys]) => call === 'set' && keys.includes('settings')).length, 1, 'stored once');
	const restartedAgain = await restartedFrom(restarted);
	assert.deepEqual(restartedAgain.browser.calls, [], 'nothing left to bring up to date');
});

test('init: style settings added after the stored ones were written start at their Classic values (Settings.migrate fills them in), stored once', async () => {
	const sandbox = loadBackground();
	await init(sandbox);
	await settle();
	const stored = sandbox.browser.store.settings, cells = stored.grid.cells;
	delete stored.grid.lines; // added in 0.10.0
	for (const key of ['clickEffect', 'hoverEffect', 'titleFont', 'shadow', 'shadowHover']) delete cells[key]; // added in 0.4.0 to 0.8.0
	delete stored.accentColor;
	const restarted = await restartedFrom(sandbox), { QDThemes } = restarted;
	assert.ok(QDThemes.equal(QDThemes.extract(restarted.app.settings), QDThemes.CLASSIC), 'in use: Classic\'s');
	assert.deepEqual(plain([restarted.app.settings.grid.lines, restarted.app.settings.grid.cells.clickEffect, restarted.app.settings.accentColor]),
		plain([QDThemes.CLASSIC.grid.lines, QDThemes.ClickEffect.none, null]), 'every key there');
	assert.deepEqual(plain(restarted.browser.store.settings.grid.lines), plain(QDThemes.CLASSIC.grid.lines), 'stored');
	assert.equal(restarted.browser.calls.filter(([call, keys]) => call === 'set' && keys.includes('settings')).length, 1, 'stored once');
});
