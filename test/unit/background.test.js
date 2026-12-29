// Smaller parts of the background page and what all pages share:
//   QDCommon (js/common.js)                       message command numbers, tile types, picture modes and CSS values,
//                                                 the addresses a tile can have, work done a few at a time
//   QDClient (js/common.js)                       the pages' messages: what each command sends, failures, listening
//   app.Backup (js/background/backup.js)          copying without transient fields, merging defaults,
//                                                 linking imported tiles to bookmarks, an import whose save fails
//   app.Images (js/background/images.js)          picture values, storage and cache (a picture storage refuses),
//                                                 a backup's pictures stored
//   app.Bookmarks (js/background/bookmarks.js)    which events count, our own changes unheard (also overlapping
//                                                 ones), the dial's folder from a path (top folders in any language),
//                                                 then read alone until a change outside it
//   app.SiteIcons (js/background/siteicons.js)    every icon drawn for Properties, only the best one for a tile
//   app.Messages (js/background/messages.js)      a handler per command; a folder or tile gone meanwhile
//   app.Download (js/background/download.js)      a downloaded page read in the encoding it names
//
// Loaded into a sandbox with a fake browser API (./load.js). Picture re-encoding (canvas) needs a
// browser: here it is stubbed, integration/startup.js and backup.js cover it. Imports with real
// pictures and original Quick Dial exports are integration/backup.js.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { load, loadBackground, plain, settle } = require('./load');
const { setup, sync, bookmark, WEBP_PICTURE } = require('./tiles');

// The kinds of tile in the tile tree (QDCommon.TileType)
const TileType = { empty: 0, folder: 1, bookmark: 2 };

test('QDCommon: every message command has its own number', () => {
	const { QDCommon } = load('js/common.js');
	const numbers = Object.values(QDCommon.Commands);
	assert.equal(new Set(numbers).size, numbers.length);
	assert.ok(Object.isFrozen(QDCommon.Commands) && Object.isFrozen(QDCommon.TileType));
	assert.deepEqual(plain(QDCommon.TileType), { back: -1, ...TileType });
});

test('QDCommon: how a picture fills its box, and pictures as CSS values', () => {
	const { QDCommon } = load('js/common.js');
	const ImageMode = QDCommon.ImageMode;
	// The background repeat, size and position a mode sets
	const styleFor = mode => {
		const style = { backgroundRepeat: 'x', backgroundSize: 'x', backgroundPosition: 'x' };
		QDCommon.applyImageMode(mode, style);
		return [style.backgroundRepeat, style.backgroundSize, style.backgroundPosition];
	};
	assert.deepEqual(styleFor(ImageMode.stretch), ['no-repeat', '100% 100%', 'center']);
	assert.deepEqual(styleFor(String(ImageMode.cover)), ['no-repeat', 'cover', 'center'], 'a select\'s value works too');
	assert.deepEqual(styleFor(ImageMode.contain), ['no-repeat', 'contain', 'center']);
	assert.deepEqual(styleFor(ImageMode.original), ['no-repeat', 'auto', 'center']);
	assert.deepEqual(styleFor(ImageMode.inherit), ['', '', ''], 'inherit: back to the CSS rule underneath');
	assert.deepEqual(styleFor(7), styleFor(ImageMode.stretch), 'anything else: stretched');
	assert.equal(QDCommon.toCssUrl('data:image/webp;base64,AA'), 'url("data:image/webp;base64,AA")');
	assert.equal(QDCommon.toCssUrl('url(/img/folder.svg)'), 'url(/img/folder.svg)');
	assert.equal(QDCommon.toCssUrl('0'), null);
	assert.equal(QDCommon.toCssUrl(null), null);
	assert.equal(QDCommon.fromCssUrl(QDCommon.toCssUrl('data:image/webp;base64,AA')), 'data:image/webp;base64,AA');
	assert.equal(QDCommon.fromCssUrl(" url( 'data:x' ) "), 'data:x');
	assert.equal(QDCommon.fromCssUrl('data:x'), 'data:x');
	assert.equal(QDCommon.fromCssUrl(null), null);
});

test('QDCommon: how a tile\'s picture fills it by default', () => {
	const { QDCommon } = load('js/common.js');
	const { ImageMode, ImageSource, defaultImageMode } = QDCommon;
	const modeOf = (type, imageSource, image = '1') => defaultImageMode({ type, image, imageSource });
	for (const icon of [ImageSource.siteIcon, ImageSource.letter, ImageSource.icon]) assert.equal(modeOf(TileType.bookmark, icon), ImageMode.contain, 'an icon is shown whole');
	assert.equal(modeOf(TileType.folder, ImageSource.icon), ImageMode.contain, 'on a folder too');
	assert.equal(modeOf(TileType.bookmark, ImageSource.file), ImageMode.cover, 'the user\'s own picture covers the tile');
	assert.equal(modeOf(TileType.folder, ImageSource.file), ImageMode.cover);
	assert.equal(modeOf(TileType.folder), ImageMode.cover, 'a folder\'s picture is the user\'s, with no source stored too');
	assert.equal(modeOf(TileType.bookmark), ImageMode.inherit, 'a screenshot of the page');
	for (const none of [null, '0']) assert.equal(modeOf(TileType.folder, undefined, none), ImageMode.inherit, 'the default folder picture');
});

test('QDCommon: the tile shape, with the default shape where a value is missing', () => {
	const { QDCommon } = load('js/common.js');
	const DEFAULT_RATIO = QDCommon.TILE_RATIO_Y / QDCommon.TILE_RATIO_X;
	assert.equal(QDCommon.tileRatio({ ratioX: 16, ratioY: 9 }), 9 / 16);
	assert.equal(QDCommon.tileRatio({ ratioX: '1', ratioY: '1' }), 1, 'form values work too');
	assert.equal(QDCommon.tileRatio({}), DEFAULT_RATIO);
	assert.equal(QDCommon.tileRatio({ ratioX: 0, ratioY: '' }), DEFAULT_RATIO, 'empty or zero: the default');
});

test('QDCommon: a folder\'s own rows and columns, else those of the settings; own ones are whole and within their limits', () => {
	const { QDCommon } = load('js/common.js'), settingsGrid = { rows: 4, columns: 5, margin: 10 };
	assert.deepEqual(plain(QDCommon.gridSize(settingsGrid, { grid: { rows: 8, columns: 12 } })), { rows: 8, columns: 12 });
	assert.deepEqual(plain(QDCommon.gridSize(settingsGrid, {})), { rows: 4, columns: 5 }, 'a folder without its own');
	assert.deepEqual(plain(QDCommon.gridSize(settingsGrid, undefined)), { rows: 4, columns: 5 }, 'a folder not known yet');
	const cleaned = size => plain(QDCommon.cleanGridSize(size));
	assert.deepEqual(cleaned({ rows: '3', columns: '4', other: 1 }), { rows: 3, columns: 4 }, 'form values work too; nothing else is kept');
	assert.deepEqual(cleaned({ rows: 0, columns: 9999 }), { rows: 1, columns: QDCommon.NUMBER_LIMITS['grid.columns'].max });
	assert.deepEqual(cleaned({ rows: 2.6, columns: 3 }), { rows: 3, columns: 3 });
	for (const none of [null, undefined, 'x', 7, {}, { rows: 3 }, { rows: 3, columns: '' }, { rows: 'a', columns: 2 }, { rows: NaN, columns: 2 }]) assert.equal(cleaned(none), null);
});

test('QDCommon.toNumber: a number, or text that is one; null for anything else', () => {
	const { QDCommon } = load('js/common.js');
	assert.deepEqual([7, 0, '7', ' 2.5 ', '-3'].map(QDCommon.toNumber), [7, 0, 7, 2.5, -3]);
	for (const none of ['', ' ', 'a', '7px', NaN, Infinity, null, undefined, true, [], {}]) assert.equal(QDCommon.toNumber(none), null);
});

// Theme accents: Firefox blue and the Windows 98 theme's navy read as text as they are; a pale yellow, a light green
// and Anori's green (just under the needed contrast on its soft background) don't
const READABLE_ACCENTS = ['#0061e0', '#000080'], PALE_ACCENTS = ['#ffd400', '#8bc34a', '#00794a'];
// A pale accent is darkened step by step, so its shade reads but is not much darker than it needs to be
const MAX_OVERSHOOT = .5;

test('QDCommon.accentInk: the accent as text, darkened only as far as a pale one needs to read on its soft background', () => {
	const { QDCommon } = load('js/common.js');
	const { accentInk, contrast, mix, ACCENT_SOFT_SHARE, TEXT_CONTRAST } = QDCommon;
	assert.equal(contrast('#000000', '#ffffff'), 21);
	assert.equal(mix('#ffffff', .5, '#000000'), '#808080', 'mixed as color-mix() does');
	const soft = accent => mix(accent, ACCENT_SOFT_SHARE, '#ffffff');
	for (const accent of READABLE_ACCENTS) assert.equal(accentInk(accent), accent, accent);
	for (const accent of PALE_ACCENTS) {
		const inkContrast = contrast(accentInk(accent), soft(accent));
		assert.ok(inkContrast >= TEXT_CONTRAST && inkContrast < TEXT_CONTRAST + MAX_OVERSHOOT, `${accent} -> ${accentInk(accent)}: ${inkContrast}`);
	}
});

test('QDCommon.getPath and setPath: values by path; levels made where missing or no object; nothing through __proto__', () => {
	const { QDCommon } = load('js/common.js'), { getPath, setPath } = QDCommon;
	const settings = { grid: { cells: 'not an object' } };
	setPath(settings, 'grid.cells.margin', 4);
	setPath(settings, 'grid.lines.width', 2);
	assert.deepEqual(plain(settings), { grid: { cells: { margin: 4 }, lines: { width: 2 } } });
	assert.equal(getPath(settings, 'grid.lines.width'), 2);
	assert.equal(getPath(settings, 'grid.missing.width'), undefined);
	const POLLUTED_KEY = 'polluted';
	for (const path of ['__proto__.' + POLLUTED_KEY, 'grid.constructor.prototype.' + POLLUTED_KEY, 'grid.__proto__']) setPath(settings, path, true);
	assert.ok(!(POLLUTED_KEY in {}) && !(POLLUTED_KEY in settings.grid), 'nothing reaches the prototypes');
	assert.equal(Object.getPrototypeOf(settings.grid), Object.getPrototypeOf(settings));
});

test('Images.pictureSize: tile pictures follow the tile shape, the default one where it is missing', () => {
	const sandbox = loadBackground(), { app } = sandbox;
	const sizeFor = grid => { app.settings = { grid }; return plain(app.Images.pictureSize()); };
	assert.deepEqual(sizeFor({ ratioX: 4, ratioY: 3 }), { width: app.Images.PREVIEW_WIDTH, height: app.Images.PREVIEW_WIDTH * 3 / 4 });
	assert.deepEqual(sizeFor({ ratioX: 16, ratioY: 9 }), { width: app.Images.PREVIEW_WIDTH, height: app.Images.PREVIEW_WIDTH * 9 / 16 });
	assert.deepEqual(sizeFor({ ratioX: '1', ratioY: '1' }), { width: app.Images.PREVIEW_WIDTH, height: app.Images.PREVIEW_WIDTH });
	assert.deepEqual(sizeFor({}), sizeFor({ ratioX: 4, ratioY: 3 }), 'no shape: the default');
	assert.deepEqual(sizeFor({ ratioX: 1, ratioY: 1, title: true, titleHeight: 20 }), sizeFor({ ratioX: 1, ratioY: 1 }), 'the Quick Dial 1.x title takes nothing off');
});

test('QDCommon.toAddress: the address a tile can have, from what was typed, or null', () => {
	const { QDCommon } = load('js/common.js');
	const KEPT = ['https://a.example/x?y#z', 'http://a.example', 'about:config', 'file:///C:/notes.txt', 'ftp://files.example/', 'moz-extension://abc/page.html', 'tel:5551234'];
	for (const address of KEPT) assert.equal(QDCommon.toAddress(address), address, address + ' is kept');
	assert.equal(QDCommon.toAddress('  example.com  '), 'https://example.com', 'no scheme: https://, spaces trimmed');
	assert.equal(QDCommon.toAddress('example.com/path'), 'https://example.com/path');
	assert.equal(QDCommon.toAddress('localhost:8080'), 'https://localhost:8080', 'a port is not a scheme');
	assert.equal(QDCommon.toAddress('intranet.example:8443/app'), 'https://intranet.example:8443/app');
	const REFUSED = ['', '   ', 'https://', 'http://', 'a b', 'javascript:alert(1)', 'JavaScript:alert(1)', 'vbscript:msgbox(1)', 'data:text/html,<p>', null, undefined, 5];
	for (const text of REFUSED) assert.equal(QDCommon.toAddress(text), null, String(text) + ' is refused');
});

test('QDClient sends each command with its fields, answers failures with empty values, and listens', async () => {
	const sandbox = load('js/common.js'), { QDClient } = sandbox, Commands = sandbox.QDCommon.Commands;
	const sent = [], listeners = [];
	let failing = false;
	sandbox.browser.runtime.sendMessage = message => { sent.push(plain(message)); return failing ? Promise.reject(new Error('no page')) : Promise.resolve(message.cmd); };
	sandbox.browser.runtime.onMessage = { addListener: listener => listeners.push(listener) };
	await QDClient.updateTile('b1', { title: 'T' });
	await QDClient.moveTile('/Work/', 'b2', 5);
	await QDClient.createBookmark('/', 'https://a.b/', 'https://a.b/');
	assert.deepEqual(sent, [
		{ cmd: Commands.updateTile, id: 'b1', value: { title: 'T' } },
		{ cmd: Commands.moveTile, path: '/Work/', id: 'b2', newIndex: 5 },
		{ cmd: Commands.createBookmark, path: '/', url: 'https://a.b/', title: 'https://a.b/' }
	]);
	failing = true;
	assert.deepEqual(plain(await QDClient.getImages(['b1'])), {});
	assert.deepEqual(plain(await QDClient.getThemes()), []);
	assert.equal(await QDClient.drawIcon({ image: 'data:image/svg+xml,x' }), null);
	assert.deepEqual(plain(await QDClient.iconSets()), []);
	assert.equal(await QDClient.iconSet('outline'), null);
	assert.deepEqual(plain(await QDClient.downloadIconSet('outline')), { error: 'no page', gone: false }, 'a download that can\'t be asked for says why');
	await assert.rejects(QDClient.getSettings(), 'other commands pass the failure on');

	const received = [];
	QDClient.listen({ [Commands.tilesChanged]: message => received.push(message.cmd) });
	assert.equal(listeners.length, 1);
	const answers = [Commands.tilesChanged, Commands.settingsChanged, Commands.getSettings].map(cmd => listeners[0]({ cmd }));
	assert.deepEqual(received, [Commands.tilesChanged], 'only the commands it was given');
	assert.deepEqual(answers, [undefined, undefined, undefined], 'a page never answers in place of the background page');
});

test('Backup._clean copies without the "__" fields', () => {
	const sandbox = loadBackground();
	const source = { a: 1, __x: 2, n: { __isLoading: true, b: [1, { __y: 1, c: 2 }] } };
	assert.deepEqual(plain(sandbox.app.Backup._clean(source)), { a: 1, n: { b: [1, { c: 2 }] } });
	assert.equal(source.__x, 2, 'the original is untouched');
});

test('Backup._mergeDefaults: imported values win, missing ones come from the defaults', () => {
	const sandbox = loadBackground(), merged = (defaults, imported) => plain(sandbox.app.Backup._mergeDefaults(defaults, imported));
	assert.deepEqual(merged({ a: 1, b: { c: 2, d: 3 } }, { b: { c: 9 }, e: 5 }), { a: 1, b: { c: 9, d: 3 }, e: 5 });
	assert.deepEqual(merged({ a: [1, 2] }, { a: [3] }), { a: [3] }, 'arrays are values, not merged');
	assert.deepEqual(merged({ a: { b: 1 } }, { a: null }), { a: null });
	assert.deepEqual(merged({ a: 1 }, undefined), { a: 1 });
});

test('Backup._attachBookmarks links tiles by id, then address or folder name, and creates the rest', async () => {
	const sandbox = loadBackground();
	const folder = { id: 'qd', children: [
		{ id: 'k1', type: 'bookmark', url: 'https://one.example/' },
		{ id: 'k2', type: 'bookmark', url: 'https://two.example/' },
		{ id: 'kf', type: 'folder', title: 'Work', children: [] }] };
	sandbox.browser.bookmarks.find('menu________').children.push(folder);
	const imported = { children: [
		{ id: 'old2', type: TileType.bookmark, url: 'https://two.example' }, // matched by address, however it is written
		{ id: 'k1', type: TileType.bookmark, url: 'https://one.example/' }, // matched by id
		{ type: TileType.empty }, null, { type: TileType.bookmark }, // gaps (a bookmark without address is unusable)
		{ id: 'oldf', type: TileType.folder, title: 'Work', grid: { rows: 9999, columns: 12 }, children: [{ id: 'x', type: TileType.bookmark, url: 'https://inner.example/' }] },
		{ id: 'old9', type: TileType.bookmark, title: 'Nine', url: 'https://nine.example/' },
		{ type: TileType.empty }] };
	const idMap = {}, stats = { tiles: 0, folders: 0, matched: 0, created: 0 };
	await sandbox.app.Backup._attachBookmarks(imported, folder, idMap, stats);
	const cellIds = plain(imported.children.map(tile => tile.id || '-'));
	assert.deepEqual(cellIds.slice(0, 6), ['k2', 'k1', '-', '-', '-', 'kf']);
	assert.equal(imported.children.length, 7, 'the gap at the end is trimmed');
	assert.deepEqual(plain(stats), { tiles: 4, folders: 1, matched: 3, created: 2 });
	assert.deepEqual(plain(imported.children[5].grid), { rows: sandbox.QDCommon.NUMBER_LIMITS['grid.rows'].max, columns: 12 }, 'a folder keeps its own grid, within the limits');
	assert.equal(idMap.old2, 'k2');
	assert.equal(idMap.oldf, 'kf');
	assert.equal(idMap.old9, cellIds[6]);
	assert.equal(sandbox.browser.bookmarks.find(cellIds[6]).title, 'Nine');
	assert.equal(sandbox.browser.bookmarks.find(idMap.x).parentId, 'kf', 'inner bookmarks are created in the matched folder');
});

test('Backup.import: nothing in use is removed until the new data is stored; a write that fails leaves it all as it was', async () => {
	const sandbox = loadBackground(), { app } = sandbox, store = sandbox.browser.store, local = sandbox.browser.storage.local;
	sandbox.console = { ...console, error: () => {} }; // the failed save is logged
	Object.assign(app.Images, { toWebp: dataUrl => Promise.resolve(dataUrl) }); // canvas needs a browser
	Object.assign(app.Language, { apply: () => Promise.resolve() });
	Object.assign(app.ContextMenus, { updateMenu: () => {} });
	Object.assign(app.Messages, { broadcast: () => {} });
	await app.Store.load();
	sandbox.browser.bookmarks.find('menu________').children.push({ id: 'qd', type: 'folder', title: 'Quick Dial', children: [
		{ id: 'a', type: 'bookmark', title: 'A', url: 'https://a.example/' },
		{ id: 'b', type: 'bookmark', title: 'B', url: 'https://b.example/' }] });
	await app.Tiles.sync(app.rootFolder, app.settings.grid.root);
	await app.Images.setTileImage(app.rootFolder.children[0], 'data:image/webp;base64,T0xEQQ==');
	await app.Images.setTileImage(app.rootFolder.children[1], 'data:image/webp;base64,T0xEQg==');
	await app.Store.save();
	const storedPictures = () => Object.keys(store).filter(key => key.startsWith('img_')).sort();
	// A backup with tile a (its bookmark is here) and tile c (a bookmark made for it), a picture from another server, rows as text
	const backup = { format: 'quickdial-ng', version: 5, settings: Object.assign(plain(app.settings), { backgroundColor: '#123456', backgroundImage: 'url(https://tracker.example/p.png)' }),
		node: { children: [
			{ id: 'a', type: TileType.bookmark, title: 'A', url: 'https://a.example/', image: '1' },
			{ id: 'old-c', type: TileType.bookmark, title: 'C', url: 'https://c.example/', image: '1' }] },
		images: { a: 'data:image/webp;base64,TkVXQQ==', 'old-c': 'data:image/webp;base64,TkVXQw==' } };
	backup.settings.grid.rows = '7';
	// ...and a style from an older version: a value that isn't one, a part it didn't have
	Object.assign(backup.settings.grid.cells, { borderColor: 'red; x', titleFont: 'x;} body{display:none' });
	delete backup.settings.grid.lines;

	const set = local.set, inUse = { settings: app.settings, rootFolder: app.rootFolder, stored: plain(store.settings) };
	local.set = items => 'settings' in items ? Promise.reject(new Error('quota')) : set(items); // the pictures fit, the settings don't
	await assert.rejects(app.Backup.import(backup), /quota/);
	assert.ok(app.settings === inUse.settings && app.rootFolder === inUse.rootFolder, 'the settings and tiles in use stay');
	assert.deepEqual(plain(store.settings), inUse.stored, 'and so do the stored ones');
	assert.deepEqual(storedPictures(), ['img_a', 'img_b'], 'the pictures of the tiles in use stay; the new tile\'s is removed again');

	local.set = set;
	const report = await app.Backup.import(backup);
	const tileC = app.rootFolder.children.find(tile => tile.url == 'https://c.example/');
	assert.equal(report.images, 2);
	assert.deepEqual(storedPictures(), ['img_a', 'img_' + tileC.id], 'the picture no new tile has is removed');
	assert.deepEqual([store.img_a, store['img_' + tileC.id]], ['data:image/webp;base64,TkVXQQ==', 'data:image/webp;base64,TkVXQw==']);
	assert.deepEqual([app.settings.backgroundColor, app.settings.backgroundImage, app.settings.grid.rows], ['#123456', null, 7],
		'a picture from another server is no picture; rows written as text count');
	const classic = sandbox.QDThemes.CLASSIC;
	assert.deepEqual(plain([app.settings.grid.cells.borderColor, app.settings.grid.cells.titleFont, app.settings.grid.lines]),
		plain([classic.grid.cells.borderColor, classic.grid.cells.titleFont, classic.grid.lines]), 'style values checked once, by Settings.migrate: Classic\'s in their place');
});

test('Bookmarks.load: after "/", a top folder by its fixed name or by the title Firefox gives it in its language; a backup keeps the fixed name', async () => {
	const sandbox = loadBackground(), { app } = sandbox, { load, portablePath } = app.Bookmarks, top = sandbox.browser.bookmarks.tree.children;
	top[0].title = 'Lesezeichen-Menü'; // Firefox in German
	top.push({ id: 'toolbar_____', type: 'folder', title: 'Lesezeichen-Symbolleiste', children: [{ id: 'd', type: 'folder', title: 'Dial', children: [] }] });
	assert.equal((await load('/toolbar/Dial')).id, 'd');
	assert.equal((await load('/Toolbar/Dial')).id, 'd', 'in any case');
	assert.equal((await load('/Lesezeichen-Symbolleiste/Dial')).id, 'd', 'the title Firefox shows');
	assert.equal((await load('/toolbar')).id, 'toolbar_____');
	assert.equal((await load('/menu/New')).parentId, 'menu________', 'a folder missing on the way is made');
	assert.equal(await load('/Bookmarks Toolbar/Dial'), null, 'no such top folder: nothing can be made beside them');
	assert.equal((await load('/')).id, 'root________');
	assert.equal((await load('Quick Dial')).parentId, 'menu________', 'a path without "/" is in the Bookmarks Menu');
	assert.deepEqual([await portablePath('/Lesezeichen-Symbolleiste/Dial'), await portablePath('/toolbar/Dial'), await portablePath('/Elsewhere/Dial'), await portablePath('Quick Dial')],
		['/toolbar/Dial', '/toolbar/Dial', '/Elsewhere/Dial', 'Quick Dial']);
	await app.Store.load();
	app.settings.grid.root = '/Lesezeichen-Symbolleiste/Dial';
	assert.equal((await app.Backup.export()).settings.grid.root, '/toolbar/Dial');
	assert.equal(app.settings.grid.root, '/Lesezeichen-Symbolleiste/Dial', 'the setting in use stays as written');
});

test('QDCommon.forEachAtOnce: at most so many at a time; after a failure no new one starts, and it rejects once the running ones end', async () => {
	const { QDCommon } = load('js/common.js');
	let running = 0, most = 0;
	const ended = [];
	await QDCommon.forEachAtOnce([1, 2, 3, 4, 5, 6, 7], 3, async item => {
		most = Math.max(most, ++running);
		await settle(item % 3);
		running--;
		ended.push(item);
	});
	assert.deepEqual([most, ended.length], [3, 7]);
	const started = [];
	ended.length = 0;
	await assert.rejects(QDCommon.forEachAtOnce([1, 2, 3, 4, 5], 2, async item => {
		started.push(item);
		await settle(1);
		ended.push(item);
		if (item == 2) throw new Error('full');
	}), /full/);
	assert.deepEqual([started, ended], [[1, 2, 3], [1, 2, 3]]);
	await QDCommon.forEachAtOnce([], 4, () => assert.fail('no items, no task'));
});

test('Images.extractFromTree stores the pictures of a backup a few at a time; a marked tile without one gets none; a refused write rejects', async () => {
	const sandbox = loadBackground(), Images = sandbox.app.Images, TILES = 10;
	let running = 0, most = 0;
	Images.toWebp = async dataUrl => {
		most = Math.max(most, ++running);
		await settle(1);
		running--;
		return dataUrl.replace('image/png', 'image/webp');
	};
	const tree = { id: 'r', children: Array.from({ length: TILES }, (_, i) => ({ id: 't' + i, type: TileType.bookmark, image: '1' })) };
	tree.children.push({ id: 'none', type: TileType.bookmark, image: '1' });
	const images = Object.fromEntries(Array.from({ length: TILES }, (_, i) => ['t' + i, 'url(data:image/png;base64,' + i + ')']));
	await Images.extractFromTree(tree, images);
	assert.equal(most, Images.CONVERT_AT_ONCE);
	assert.deepEqual([sandbox.browser.store.img_t9, tree.children[9].image], ['data:image/webp;base64,9', '1']);
	assert.ok(!('image' in tree.children[TILES]), 'marked, but not in the backup: made again');
	sandbox.browser.storage.local.set = () => Promise.reject(new Error('quota'));
	await assert.rejects(Images.extractFromTree({ id: 'r', children: [{ id: 'n', image: '1' }] }, { n: 'data:image/png;base64,AA' }), /quota/);
});

test('Images: unwrap, ids in a tree', () => {
	const { app } = loadBackground();
	assert.equal(app.Images.unwrap('url("data:image/png;base64,AA")'), 'data:image/png;base64,AA');
	assert.equal(app.Images.unwrap(" url( 'x.png' ) "), 'x.png');
	assert.equal(app.Images.unwrap('data:x'), 'data:x');
	assert.equal(app.Images.unwrap(null), null);
	const tree = { id: 'r', image: '1', children: [{ id: 'a', image: '0' }, { id: 'b', image: '1' }, { type: TileType.empty }, { id: 'f', children: [{ id: 'c', image: '1' }] }] };
	assert.deepEqual(plain(app.Images.idsInTree(tree)), ['r', 'b', 'c']);
	assert.deepEqual(plain(app.Images.idsInTree(null)), []);
});

test('Images.setTileImage stores, keeps, marks failed and removes pictures', async () => {
	const sandbox = loadBackground(), Images = sandbox.app.Images, store = sandbox.browser.store, calls = sandbox.browser.calls;
	const tile = { id: 'a' };
	await Images.setTileImage(tile, 'url(data:image/webp;base64,AA)');
	assert.deepEqual([tile.image, store.img_a], ['1', 'data:image/webp;base64,AA']);
	calls.length = 0;
	await Images.setTileImage(tile, 'data:image/webp;base64,AA');
	await Images.setTileImage(tile, '1');
	assert.equal(calls.length, 0, 'the same picture again: not written');
	assert.deepEqual(plain(await Images.get(['a', 'zz'])), { a: 'data:image/webp;base64,AA' }, 'from the cache');
	Images._cache.clear();
	assert.deepEqual(plain(await Images.get(['a'])), { a: 'data:image/webp;base64,AA' }, 'from storage');
	await Images.setTileImage(tile, '0');
	assert.deepEqual([tile.image, 'img_a' in store], ['0', false], 'failed: marked, old picture removed');
	await Images.setTileImage(tile, null);
	assert.ok(!('image' in tile));
	calls.length = 0;
	await Images.setTileImage(tile, null);
	assert.equal(calls.length, 0, 'no picture to remove: nothing written');
});

// What the pages would put in url("...") and ask another server for, on every new tab
const ADDRESS_OF_A_PICTURE = 'https://tracker.example/tile.png';
const NOT_PICTURES = [ADDRESS_OF_A_PICTURE, 'url(' + ADDRESS_OF_A_PICTURE + ')', 'url("' + ADDRESS_OF_A_PICTURE + '")', '//tracker.example/tile.png', '/img/folder.svg',
	'data:text/html,<p>', 'data:image/png;base64,AA"), url("' + ADDRESS_OF_A_PICTURE, 'data:image/png;base64,AA\\22), url(' + ADDRESS_OF_A_PICTURE, 'data:image/png;base64,AA BB', 7, {}];

test('Images.setTileImage: only a picture itself (a data URL) is stored; an address or anything else is no picture', async () => {
	const sandbox = loadBackground(), Images = sandbox.app.Images, store = sandbox.browser.store;
	// As the icon picker writes an icon of an SVG set (js/iconpicker.js), and as a canvas or a file gives a picture
	const SVG_ICON = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M3 12l9-9 9 9" transform="rotate(45)" style=\'fill: #fff\'/></svg>');
	for (const picture of [SVG_ICON, 'data:image/webp;base64,UklGRg==', 'data:image/png;base64,iVBORw0KGgo+/A==', 'data:image/jpeg;charset=utf-8;base64,AA']) {
		const tile = { id: 'a' };
		assert.equal(await Images.setTileImage(tile, picture), true);
		assert.deepEqual([tile.image, store.img_a], ['1', picture], picture);
	}
	for (const notPicture of NOT_PICTURES) {
		const tile = { id: 'b' }, name = String(notPicture);
		await Images.setTileImage(tile, notPicture);
		assert.deepEqual([tile.image, 'img_b' in store], [undefined, false], name + ': a tile without a picture gets none');
		await Images.setTileImage(tile, WEBP_PICTURE);
		await Images.setTileImage(tile, notPicture);
		assert.deepEqual([tile.image, 'img_b' in store], [undefined, false], name + ': as no picture, so the one it had goes');
	}
});

test('Backup.import: a tile picture that is an address is not stored, in the backup\'s pictures or in its tiles; the other pictures are', async () => {
	const sandbox = await setup([bookmark('a'), bookmark('b'), bookmark('c')]), { app } = sandbox, store = sandbox.browser.store;
	Object.assign(app.Images, { toWebp: dataUrl => Promise.resolve(dataUrl) }); // canvas needs a browser
	Object.assign(app.Language, { apply: () => Promise.resolve() });
	Object.assign(app.ContextMenus, { updateMenu: () => {} });
	Object.assign(app.Messages, { broadcast: () => {} });
	await sync(sandbox);
	const backup = { format: 'quickdial-ng', version: 5, settings: plain(app.settings), node: { children: [
		{ id: 'a', type: TileType.bookmark, title: 'A', url: 'https://a.example/', image: '1' },
		{ id: 'b', type: TileType.bookmark, title: 'B', url: 'https://b.example/', image: '1' },
		// As the original Quick Dial kept a picture: in the tile itself
		{ id: 'c', type: TileType.bookmark, title: 'C', url: 'https://c.example/', image: 'url(' + ADDRESS_OF_A_PICTURE + ')' }] },
	images: { a: ADDRESS_OF_A_PICTURE, b: WEBP_PICTURE } };
	const report = await app.Backup.import(backup);
	await settle();
	assert.equal(report.images, 1);
	assert.deepEqual(plain(app.rootFolder.children.map(tile => tile.image || null)), [null, '1', null], 'a tile without a picture gets one made, as any new tile');
	assert.deepEqual(Object.keys(store).filter(key => key.startsWith('img_')), ['img_b']);
	assert.equal(store.img_b, WEBP_PICTURE);
	assert.ok(!JSON.stringify(store).includes('tracker.example'), 'the address is nowhere in storage');
});

test('Images.setTileImage: a picture storage refuses is not the tile\'s; the tile keeps the one it had, or gets none that the dial asks for again', async () => {
	const sandbox = loadBackground(), Images = sandbox.app.Images, local = sandbox.browser.storage.local;
	const OLD_PICTURE = 'data:image/webp;base64,T0xE', NEW_PICTURE = 'data:image/webp;base64,TkVX';
	const errors = [];
	sandbox.console = { ...console, error: (...args) => { errors.push(args[0]); } };
	const withPicture = { id: 'a' }, withoutPicture = { id: 'b' };
	assert.equal(await Images.setTileImage(withPicture, OLD_PICTURE), true, 'stored');
	const workingSet = local.set;
	local.set = () => Promise.reject(new Error('quota'));
	assert.equal(await Images.setTileImage(withPicture, NEW_PICTURE), false, 'refused');
	assert.equal(withPicture.image, '1', 'the tile keeps its picture');
	assert.deepEqual(plain(await Images.get(['a'])), { a: OLD_PICTURE }, 'the old one, read again from storage');
	assert.equal(await Images.setTileImage(withoutPicture, NEW_PICTURE), false);
	assert.equal(withoutPicture.image, '0', 'a tile that had none: none could be made');
	assert.deepEqual(plain(await Images.get(['b'])), {});
	assert.equal(errors.length, 2, 'each failure is logged');
	await assert.rejects(Images.storeTileImage({ id: 'c' }, NEW_PICTURE), /quota/, 'storeTileImage rejects with what storage said');
	let finishWrite;
	local.set = () => new Promise((resolve, reject) => { finishWrite = () => reject(new Error('quota')); }); // refused only later
	const refusedLater = Images.setTileImage(withPicture, NEW_PICTURE);
	local.set = workingSet;
	await Images.setTileImage(withPicture, 'data:image/webp;base64,TkVXRVI=');
	finishWrite();
	await refusedLater;
	assert.equal(Images.cached('a'), 'data:image/webp;base64,TkVXRVI=', 'a refused write doesn\'t undo a newer picture');
});

// Runs every listener of a bookmark event, as Firefox does when a bookmark changes
const fireBookmarkEvent = (sandbox, event, ...args) => { for (const listener of [...sandbox.browser.bookmarks[event].listeners]) listener(...args); };

test('Bookmarks: events outside the tree are ignored; quietly() hears nothing during the change and hears again after it', async () => {
	const sandbox = loadBackground(), Bookmarks = sandbox.app.Bookmarks, changedListeners = sandbox.browser.bookmarks.onChanged.listeners;
	let resyncs = 0;
	Bookmarks._resync = () => { resyncs++; };
	assert.ok(Bookmarks._isTracked('anything'), 'tree not loaded yet: everything counts');
	sandbox.app.rootFolder = { id: 'qd', children: [{ id: 'a' }, { id: 'f', children: [{ id: 'b' }] }] };
	assert.ok(Bookmarks._isTracked('b') && Bookmarks._isTracked('x', 'qd') && !Bookmarks._isTracked('x', 'y') && !Bookmarks._isTracked(undefined));
	Bookmarks.initListener();
	const answer = await Bookmarks.quietly('onChanged', () => { fireBookmarkEvent(sandbox, 'onChanged', 'a', {}); return Promise.resolve(5); });
	assert.deepEqual([answer, resyncs], [5, 0], 'the change\'s own event is not heard');
	const heardAfter = async (what, quietChange) => {
		const before = resyncs;
		await quietChange().catch(() => {});
		fireBookmarkEvent(sandbox, 'onChanged', 'a', {});
		assert.equal(resyncs, before + 1, what);
	};
	await heardAfter('heard after a change', () => Bookmarks.quietly('onChanged', () => Promise.resolve()));
	await assert.rejects(Bookmarks.quietly('onChanged', () => Promise.reject(new Error('no'))));
	await heardAfter('heard after a failed change', () => Promise.resolve());
	assert.throws(() => Bookmarks.quietly('onChanged', () => { throw new Error('sync'); }));
	await heardAfter('heard after a change that threw', () => Promise.resolve());
	Bookmarks.removeListener();
	assert.equal(changedListeners.size, 0);
	assert.equal(await Bookmarks.update('a', { title: 'T' }), true);
	await settle(0);
	assert.deepEqual(plain(sandbox.browser.calls.at(-1)), ['update', 'a', { title: 'T' }]);
	sandbox.browser.bookmarks.update = () => Promise.reject(new Error('refused'));
	assert.equal(await Bookmarks.update('a', { url: 'https://b.example/' }), false, 'a refused change answers false, never rejects');
});

test('Bookmarks.quietly: changes of our own that overlap are all unheard until the last one is done; one during an import doesn\'t listen again', async () => {
	const sandbox = loadBackground(), Bookmarks = sandbox.app.Bookmarks;
	let resyncs = 0;
	Bookmarks._resync = () => { resyncs++; };
	sandbox.app.rootFolder = { id: 'qd', children: [{ id: 'a' }, { id: 'b' }] };
	Bookmarks.initListener();
	const finishers = [];
	const pendingChange = () => Bookmarks.quietly('onChanged', () => new Promise(resolve => { finishers.push(resolve); }));
	const first = pendingChange(), second = pendingChange(); // as Apply to tiles updates a few bookmarks at a time
	finishers[0]();
	await first;
	fireBookmarkEvent(sandbox, 'onChanged', 'b', {}); // the second change's own event
	assert.equal(resyncs, 0, 'not heard while the second change is under way');
	finishers[1]();
	await second;
	fireBookmarkEvent(sandbox, 'onChanged', 'a', {}); // someone changes a bookmark in the Library
	assert.equal(resyncs, 1, 'heard once both are done');
	Bookmarks.removeListener(); // as Backup.import does while it rebuilds the tree
	await Bookmarks.quietly('onChanged', () => Promise.resolve());
	fireBookmarkEvent(sandbox, 'onChanged', 'a', {});
	assert.equal(resyncs, 1, 'a change of our own doesn\'t make the listener come back during an import');
});

test('Bookmarks.load: the folder found is read alone the next time, not the folders on the way, until a change outside it', async () => {
	const sandbox = loadBackground(), { app } = sandbox, bookmarks = sandbox.browser.bookmarks;
	bookmarks.find('menu________').children.push({ id: 'w', type: 'folder', title: 'Work', children: [
		{ id: 'qd', type: 'folder', title: 'Dial', children: [{ id: 'a', type: 'bookmark', title: 'A', url: 'https://a.example/' }] }] });
	const reads = [];
	for (const method of ['getSubTree', 'getChildren']) {
		const read = bookmarks[method];
		bookmarks[method] = id => { reads.push(method + ' ' + id); return read(id); };
	}
	const loadRoot = async (path = 'Work/Dial') => {
		reads.length = 0;
		const item = await app.Bookmarks.load(path);
		return [item && item.id, ...reads];
	};
	const WALKED = ['qd', 'getChildren menu________', 'getChildren w', 'getSubTree qd'], READ_ALONE = ['qd', 'getSubTree qd'];
	app.Bookmarks._resync = () => {};
	app.rootFolder = { id: 'qd', children: [{ id: 'a' }] };
	app.Bookmarks.initListener();
	assert.deepEqual(await loadRoot(), WALKED, 'found one level at a time; only the folder itself is read with what it holds');
	assert.deepEqual(await loadRoot(), READ_ALONE, 'then read alone');
	fireBookmarkEvent(sandbox, 'onChanged', 'a', { title: 'B' });
	fireBookmarkEvent(sandbox, 'onCreated', 'n', { parentId: 'qd' });
	fireBookmarkEvent(sandbox, 'onMoved', 'a', { parentId: 'qd', oldParentId: 'qd' });
	fireBookmarkEvent(sandbox, 'onRemoved', 'a', { parentId: 'qd' });
	assert.deepEqual(await loadRoot(), READ_ALONE, 'changes inside the folder');
	fireBookmarkEvent(sandbox, 'onCreated', 'x', { parentId: 'w' }); // another "Dial" may come first now
	assert.deepEqual(await loadRoot(), WALKED, 'a change on the way: looked for again');
	fireBookmarkEvent(sandbox, 'onMoved', 'a', { parentId: 'menu________', oldParentId: 'qd' });
	assert.deepEqual(await loadRoot(), WALKED, 'a tile moved out of it: the other folder changed too');
	bookmarks.find('qd').title = 'Renamed';
	fireBookmarkEvent(sandbox, 'onChanged', 'qd', { title: 'Renamed' });
	const afterRename = await loadRoot();
	assert.notEqual(afterRename[0], 'qd', 'the folder itself renamed: the path names a new one, as before');
	assert.deepEqual(afterRename.slice(1), ['getChildren menu________', 'getChildren w']);
	bookmarks.find('w').children.pop(); // removed while nobody listened
	app.rootFolder = { id: afterRename[0], children: [] };
	const afterRemoval = await loadRoot();
	assert.equal(afterRemoval[1], 'getSubTree ' + afterRename[0], 'tried alone first');
	assert.deepEqual(afterRemoval.slice(2, 4), ['getChildren menu________', 'getChildren w'], 'gone: looked for by its path again');
	assert.deepEqual((await loadRoot('Work'))[1], 'getChildren menu________', 'another path: looked for');
	// A change on the way while it is looked for: what was read may be older than the change
	const walkingRead = bookmarks.getChildren;
	bookmarks.getChildren = id => {
		if (id === 'w') fireBookmarkEvent(sandbox, 'onCreated', 'y', { parentId: 'menu________' });
		return walkingRead(id);
	};
	await loadRoot();
	bookmarks.getChildren = walkingRead;
	assert.deepEqual((await loadRoot()).slice(1, 3), ['getChildren menu________', 'getChildren w'], 'not remembered then');
	app.Bookmarks.removeListener(); // An import: what changes meanwhile is not heard
	assert.deepEqual((await loadRoot()).slice(1, 2), ['getChildren menu________']);
});

test('SiteIcons.find draws every icon for Properties to choose from, only the best one for a tile', async () => {
	const sandbox = loadBackground(), SiteIcons = sandbox.app.SiteIcons, SIZES = [16, 180, 32], drawn = [];
	SiteIcons._readPage = () => Promise.resolve({ title: 'Site', candidates: SIZES.map(size => ({ href: 'https://a.example/' + size + '.png', size })) });
	SiteIcons._load = candidate => Promise.resolve({ image: {}, dataUrl: candidate.href, width: candidate.size, height: candidate.size, isVector: false });
	SiteIcons._compose = icon => { drawn.push(icon.width); return 'picture ' + icon.width; };
	const pictures = found => plain(found.icons.map(icon => icon.picture));
	assert.deepEqual(pictures(await SiteIcons.find('https://a.example/')), ['picture 180', 'picture 32', 'picture 16']);
	assert.deepEqual(drawn, [180, 32, 16]);
	drawn.length = 0;
	const best = await SiteIcons.find('https://a.example/', true);
	assert.deepEqual([best.title, pictures(best), drawn], ['Site', ['picture 180'], [180]]);
});

test('SiteIcons: the user\'s cookies go with the page and with what it names on its own host, not to another site, nor where its own address sends on', async () => {
	const sandbox = loadBackground(), { SiteIcons, Download } = sandbox.app;
	const PAGE = 'https://a.example/start', MAX_BYTES = 1000;
	// Download.get as the sites would answer: the address that sends on elsewhere fails when redirects are refused
	const SENDS_ON = 'https://a.example/sends-on.png', MISSING = 'https://a.example/missing.png', asked = [];
	Download.get = (href, { request }) => {
		asked.push([href, request.credentials, request.redirect || 'follow', request.referrerPolicy]);
		const answers = href !== MISSING && !(href === SENDS_ON && request.redirect === 'error');
		return Promise.resolve(answers ? { url: href, type: 'image/png', bytes: new Uint8Array(1) } : null);
	};
	const requestsFor = async (href, pageUrl) => { asked.length = 0; await SiteIcons._download(href, MAX_BYTES, pageUrl); return asked.map(request => request.slice(1).join(' ')); };
	assert.deepEqual(await requestsFor(PAGE), ['include follow no-referrer'], 'the page itself, as the browser would open it');
	assert.deepEqual(await requestsFor('https://a.example/icon.png', PAGE), ['include error no-referrer'], 'its own host');
	assert.deepEqual(await requestsFor('http://a.example:8080/icon.png', PAGE), ['include error no-referrer'], 'its own host, another port');
	assert.deepEqual(await requestsFor(SENDS_ON, PAGE), ['include error no-referrer', 'omit follow no-referrer'], 'its own address that sends on: followed without cookies');
	assert.deepEqual(await requestsFor(MISSING, PAGE), ['include error no-referrer', 'omit follow no-referrer']);
	for (const elsewhere of ['https://bank.example/transfer?to=x', 'https://cdn.a.example/icon.png', 'https://a.example.evil.example/icon.png', 'data:image/png;base64,AA'])
		assert.deepEqual(await requestsFor(elsewhere, PAGE), ['omit follow no-referrer'], elsewhere);
});

test('SiteIcons.find: the icons and the manifest a page names are downloaded as named by the page it came from, after redirects', async () => {
	const sandbox = loadBackground(), { SiteIcons } = sandbox.app, downloads = [];
	const ARRIVED_AT = 'https://www.a.example/home';
	const page = '<title>Site</title><link rel="icon" href="/own.png"><link rel="icon" href="https://other.example/icon.png"><link rel="manifest" href="https://other.example/app.json">';
	SiteIcons._download = (href, maxBytes, pageUrl) => {
		downloads.push([href, pageUrl || null]);
		if (href == 'https://a.example/') return Promise.resolve({ url: ARRIVED_AT, type: 'text/html', bytes: new TextEncoder().encode(page) });
		return Promise.resolve(href.endsWith('.json') ? { url: href, type: 'application/json', bytes: new TextEncoder().encode('{"icons":[{"src":"/in-manifest.png"}]}') } : null);
	};
	sandbox.TextDecoder = TextDecoder;
	sandbox.DOMParser = class { parseFromString() { return fakeDocument(); } };
	const link = attributes => ({ getAttribute: name => attributes[name] || null });
	const fakeDocument = () => ({ title: 'Site', querySelector: selector => selector.startsWith('link[rel~="manifest"') ? link({ href: 'https://other.example/app.json' }) : null,
		querySelectorAll: () => [link({ rel: 'icon', href: '/own.png' }), link({ rel: 'icon', href: 'https://other.example/icon.png' })] });
	await SiteIcons.find('https://a.example/');
	assert.deepEqual(downloads.sort(), [
		['https://a.example/', null],
		['https://other.example/app.json', ARRIVED_AT],
		['https://other.example/icon.png', ARRIVED_AT],
		['https://other.example/in-manifest.png', ARRIVED_AT],
		['https://www.a.example/favicon.ico', ARRIVED_AT],
		['https://www.a.example/own.png', ARRIVED_AT]]);
});

test('Download.decodePage reads a page in the encoding of its byte order mark, its header or its <meta> tag, else as UTF-8', () => {
	const sandbox = loadBackground(), { decodePage } = sandbox.app.Download;
	sandbox.TextDecoder = TextDecoder;
	const WORD = 'Привіт', WORD_1251 = [0xCF, 0xF0, 0xE8, 0xE2, 0xB3, 0xF2], UTF16_MARK = [0xFF, 0xFE];
	const page = (head, titleBytes) => Buffer.concat([Buffer.from('<html><head>' + head + '<title>'), Buffer.from(titleBytes), Buffer.from('</title></head></html>')]);
	const title = (bytes, contentType) => /<title>(.*)<\/title>/.exec(decodePage(bytes, contentType))[1];
	assert.equal(title(page('', WORD_1251), 'text/html; charset=windows-1251'), WORD, 'named in the header');
	assert.equal(title(page('<meta charset="windows-1251">', WORD_1251), 'text/html'), WORD, 'named in a meta tag');
	assert.equal(title(page('<meta http-equiv="Content-Type" content="text/html; charset=windows-1251">', WORD_1251), null), WORD, 'named in the older meta tag');
	assert.equal(title(page('', Buffer.from(WORD)), 'text/html'), WORD, 'not named: UTF-8');
	assert.equal(title(page('<meta charset="no-such-encoding">', Buffer.from(WORD)), 'text/html; charset=x-unknown'), WORD, 'names of no encoding are passed over');
	assert.equal(title(page('<meta charset="windows-1251">', Buffer.from(WORD)), 'text/html; charset=utf-8'), WORD, 'the header comes before the tag');
	const marked = Buffer.concat([Buffer.from(UTF16_MARK), Buffer.from('<title>' + WORD + '</title>', 'utf16le')]);
	assert.equal(title(marked, 'text/html; charset=utf-8'), WORD, 'the byte order mark comes before the header');
});

test('Messages: a handler for every command the pages send; a folder or tile gone meanwhile answers null, nothing throws', async () => {
	const sandbox = loadBackground(), { app, QDCommon } = sandbox, Commands = QDCommon.Commands;
	await app.Store.load();
	sandbox.browser.bookmarks.find('menu________').children.push({ id: 'qd', type: 'folder', title: 'Quick Dial', children: [
		{ id: 'a', type: 'bookmark', title: 'A', url: 'https://a.example/' }] });
	await app.Tiles.sync(app.rootFolder, app.settings.grid.root);
	const FIRST_PAGE_COMMAND = 100; // from here on, the commands go to the pages
	const pageCommands = Object.entries(Commands).filter(([, number]) => number < FIRST_PAGE_COMMAND).map(([name]) => name);
	assert.deepEqual(pageCommands.filter(name => typeof app.Messages.handlers[Commands[name]] != 'function'), []);
	const handle = request => app.Messages.handlers[request.cmd](request);
	const gone = '/Renamed meanwhile/';
	assert.equal(await handle({ cmd: Commands.createBookmark, path: gone, url: 'https://b.example/', title: 'B' }), null);
	assert.equal(await handle({ cmd: Commands.createFolder, path: gone, name: 'F' }), null);
	assert.equal(await handle({ cmd: Commands.moveTile, path: gone, id: 'a', newIndex: 1 }), null);
	assert.equal(await handle({ cmd: Commands.deleteTile, path: gone, id: 'a' }), null);
	assert.equal(await handle({ cmd: Commands.refreshTile, path: '/', id: 'gone' }), null);
	assert.equal(await handle({ cmd: Commands.getFolder, path: gone }), null);
	assert.equal(await handle({ cmd: Commands.updateTile, id: 'gone', value: { title: 'X' } }), false);
	assert.equal(await handle({ cmd: Commands.moveTile, path: '/', id: 'gone', newIndex: 1 }), false, 'a tile not in the folder');
	assert.equal(await handle({ cmd: Commands.deleteTile, path: '/', id: 'gone' }), false);
	assert.deepEqual(plain(app.rootFolder.children.map(tile => tile.id)), ['a'], 'nothing changed');
	assert.equal(await handle({ cmd: Commands.deleteTile, path: '/', id: 'a' }), true, 'a folder that is there: done');
	assert.deepEqual(plain(app.rootFolder.children.map(tile => tile.id)), []);
});
