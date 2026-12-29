// app.Tiles (js/background/tiles.js): the tile tree, its sync with the bookmarks folder, and edits
// (swap, new bookmark or folder, delete), and what they refuse: separators, a tile not in the folder, a cell the dial
// can't show, a sync that fails. How tiles get their titles and pictures: tilepictures.test.js.
//
// The tile tree mirrors the "Quick Dial" bookmarks folder: a folder's children are its cells in order,
// with { type: 0 } for a gap; tiles keep their cells while bookmarks come and go. Here the bookmarks are
// the fake API's tree (browser.bookmarks.tree in ./load.js), changed directly, then sync() is called as
// the background page does on a bookmark event. cellIds() shows a folder's cells by bookmark id ('-': a gap).
// Related: the same through real bookmark events, with pictures, is integration/sync.js.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadBackground, plain, settle } = require('./load');
const { TileType, EMPTY_CELL, setup, sync, cellIds, bookmark, bookmarkFolder, WEBP_PICTURE } = require('./tiles');

test('sync builds the tree from the folder: bookmarks, folders, their order', async () => {
	const sandbox = await setup([bookmark('a'), bookmarkFolder('f', 'F', [bookmark('c')]), bookmark('b')]);
	await sync(sandbox);
	const root = sandbox.app.rootFolder;
	assert.equal(root.id, 'qd');
	assert.deepEqual(cellIds(root), ['a', 'f', 'b']);
	assert.deepEqual(plain(root.children.map(tile => tile.type)), [TileType.bookmark, TileType.folder, TileType.bookmark]);
	assert.deepEqual(cellIds(root.children[1]), ['c']);
	assert.equal(root.children[0].url, 'https://a.example/');
});

test('sync keeps cells: a removed bookmark leaves a gap, new ones fill gaps first, the end is trimmed', async () => {
	const sandbox = await setup([bookmark('a'), bookmark('b'), bookmark('c')]);
	await sync(sandbox);
	const folder = sandbox.browser.bookmarks.find('qd');
	const removeBookmark = id => { folder.children = folder.children.filter(child => child.id !== id); };
	removeBookmark('b');
	await sync(sandbox);
	assert.deepEqual(cellIds(sandbox.app.rootFolder), ['a', '-', 'c']);
	folder.children.push(bookmark('d'));
	await sync(sandbox);
	assert.deepEqual(cellIds(sandbox.app.rootFolder), ['a', 'd', 'c']);
	removeBookmark('c');
	await sync(sandbox);
	assert.deepEqual(cellIds(sandbox.app.rootFolder), ['a', 'd'], 'a bookmark gone from the end leaves no gap');
	sandbox.app.rootFolder.children.splice(1, 0, null); // a broken cell from old data
	await sync(sandbox);
	assert.deepEqual(cellIds(sandbox.app.rootFolder), ['a', '-', 'd'], 'a null cell becomes a gap');
});

test('sync: a bookmark gone from the end leaves no gap at the end, also when a gap was before it', async () => {
	const sandbox = await setup([bookmark('a'), bookmark('b'), bookmark('c')]);
	await sync(sandbox);
	const folder = sandbox.browser.bookmarks.find('qd');
	folder.children = folder.children.filter(child => child.id !== 'b');
	await sync(sandbox);
	assert.deepEqual(cellIds(sandbox.app.rootFolder), ['a', '-', 'c']);
	folder.children = folder.children.filter(child => child.id !== 'c');
	await sync(sandbox);
	assert.deepEqual(cellIds(sandbox.app.rootFolder), ['a']);
});

test('sync: an address the browser writes its own way ("https://a.example" kept with a "/") is no new address: the picture and its lock stay', async () => {
	const sandbox = await setup([bookmark('a')]);
	await sync(sandbox);
	const [tile] = sandbox.app.rootFolder.children;
	await sandbox.app.Images.setTileImage(tile, WEBP_PICTURE);
	Object.assign(tile, { url: 'https://A.example', imageLocked: true });
	await sync(sandbox);
	assert.equal(tile.url, 'https://a.example/', 'the tile takes the address as the bookmark has it');
	assert.equal(tile.image, '1');
	assert.equal(tile.imageLocked, true);
	assert.ok((await sandbox.app.Images.get(['a'])).a, 'the picture is still stored');
});

// A separator of the fake tree (Firefox lists them among a folder's children)
const separator = id => ({ id, type: 'separator', title: '' });

test('sync: a separator gets no cell, so a new bookmark listed before it keeps its tile', async () => {
	const sandbox = await setup([separator('s'), bookmark('a')]);
	await sync(sandbox);
	assert.deepEqual(cellIds(sandbox.app.rootFolder), ['a']);
	sandbox.browser.bookmarks.find('qd').children.unshift(bookmark('b'));
	await sync(sandbox);
	await sync(sandbox);
	assert.deepEqual(cellIds(sandbox.app.rootFolder), ['a', 'b'], 'still there after the next sync');
});

test('sync: a separator\'s cell stored before becomes a plain gap, which a new bookmark then fills for good', async () => {
	const sandbox = await setup([bookmark('a'), separator('s')]);
	await sync(sandbox);
	const root = sandbox.app.rootFolder;
	root.children.unshift({ type: TileType.empty, id: 's', title: '', url: 'https://old.example/' }); // as stored before
	await sync(sandbox);
	assert.deepEqual(plain(root.children[0]), EMPTY_CELL, 'nothing of the separator is left');
	sandbox.browser.bookmarks.find('qd').children.unshift(bookmark('b'));
	await sync(sandbox);
	await sync(sandbox);
	assert.deepEqual(cellIds(root), ['b', 'a']);
	assert.equal(root.children[0].url, 'https://b.example/');
});

test('the root folder is a folder: a bookmark of the same name before it is passed over', async () => {
	const sandbox = await setup([bookmark('a')]);
	sandbox.browser.bookmarks.find('menu________').children.unshift({ ...bookmark('link'), title: 'Quick Dial' });
	assert.equal((await sandbox.app.Bookmarks.load('Quick Dial')).id, 'qd');
});

test('sync: a new address drops the stored picture and its lock; a gone bookmark takes its picture with it', async () => {
	const sandbox = await setup([bookmark('a'), bookmark('b')]);
	await sync(sandbox);
	await sandbox.app.Images.setTileImage(sandbox.app.rootFolder.children[0], 'data:image/webp;base64,AAAA');
	await sandbox.app.Images.setTileImage(sandbox.app.rootFolder.children[1], 'data:image/webp;base64,BBBB');
	sandbox.app.rootFolder.children[0].imageLocked = true;
	const folder = sandbox.browser.bookmarks.find('qd');
	folder.children[0].url = 'https://moved.example/';
	folder.children.pop();
	await sync(sandbox);
	await settle();
	assert.equal(sandbox.app.rootFolder.children[0].image, undefined);
	assert.equal(sandbox.app.rootFolder.children[0].imageLocked, undefined, 'nothing is left to keep: the tile gets a picture for its new address');
	assert.ok(!('img_a' in sandbox.browser.store) && !('img_b' in sandbox.browser.store));
});

// A tile is moved between the dial's folders in the browser's bookmarks (the dial itself only swaps cells)
const moveBookmark = (sandbox, id, fromFolderId, toFolderId) => {
	const oldSiblings = sandbox.browser.bookmarks.find(fromFolderId).children;
	const moved = oldSiblings.splice(oldSiblings.findIndex(child => child.id === id), 1)[0];
	sandbox.browser.bookmarks.find(toFolderId).children.push(moved);
};
const PICTURE_OF_A_FILE = 3; // QDCommon.ImageSource.file

test('sync: a tile moved to another folder of the dial keeps its picture, its locks and its own object; its old cell is a gap', async () => {
	// The folder before the tile is synced first, the folder after it last: the tile must reach both
	const sandbox = await setup([bookmarkFolder('before', 'Before'), bookmark('a'), bookmark('b'), bookmarkFolder('after', 'After', [bookmark('c')])]);
	await sync(sandbox);
	const { app, browser } = sandbox, Tiles = app.Tiles;
	const tile = Tiles.getTileById('a');
	await app.Images.setTileImage(tile, WEBP_PICTURE);
	Object.assign(tile, { imageSource: PICTURE_OF_A_FILE, imageLocked: true, titleLocked: true });
	const kept = { id: 'a', type: TileType.bookmark, title: 'A', url: 'https://a.example/', image: '1', imageSource: PICTURE_OF_A_FILE, imageLocked: true, titleLocked: true };
	// Each move: from which folder, to which, and the root's cells afterwards
	const moves = [['qd', 'before', ['before', '-', 'b', 'after']], ['before', 'after', ['before', '-', 'b', 'after']], ['after', 'qd', ['before', 'a', 'b', 'after']]];
	for (const [fromFolder, toFolder, rootCells] of moves) {
		const move = fromFolder + ' to ' + toFolder;
		moveBookmark(sandbox, 'a', fromFolder, toFolder);
		await sync(sandbox);
		await settle();
		assert.equal(Tiles.getTileById('a'), tile, move + ': the same tile, so work under way on it is not lost');
		assert.deepEqual(plain(tile), kept, move);
		assert.equal(browser.store.img_a, WEBP_PICTURE, move + ': its picture stays stored');
		assert.deepEqual(cellIds(app.rootFolder), rootCells, move + ': a gap where it was, the first gap where it went');
	}
	assert.deepEqual([cellIds(Tiles.getTileById('before')), cellIds(Tiles.getTileById('after'))], [[], ['c']], 'no gap is left at the end of a folder it left');
});

test('sync: a folder moved to another folder brings its tiles and their pictures; a tile moved out of the dial still loses its picture', async () => {
	const sandbox = await setup([bookmarkFolder('work', 'Work', [bookmark('a'), bookmark('b')]), bookmarkFolder('archive', 'Archive')]);
	await sync(sandbox);
	const { app, browser } = sandbox, Tiles = app.Tiles;
	await app.Images.setTileImage(Tiles.getTileById('a'), WEBP_PICTURE);
	await app.Images.setTileImage(Tiles.getTileById('b'), WEBP_PICTURE);
	Tiles.getTileById('work').grid = { rows: 2, columns: 2 };
	moveBookmark(sandbox, 'work', 'qd', 'archive');
	moveBookmark(sandbox, 'b', 'work', 'qd'); // ...and one of its tiles out of it, in the same sync
	await sync(sandbox);
	await settle();
	assert.deepEqual(cellIds(app.rootFolder), ['b', 'archive'], 'the tile fills the gap the folder left');
	assert.deepEqual(cellIds(Tiles.getTileById('archive')), ['work']);
	assert.deepEqual(plain(Tiles.getTileById('work').grid), { rows: 2, columns: 2 }, 'the folder keeps its own grid');
	assert.deepEqual(cellIds(Tiles.getTileById('work')), ['a']);
	assert.deepEqual([Tiles.getTileById('a').image, Tiles.getTileById('b').image, Object.keys(browser.store).filter(key => key.startsWith('img_')).sort()], ['1', '1', ['img_a', 'img_b']]);
	moveBookmark(sandbox, 'b', 'qd', 'menu________'); // out of the Quick Dial folder: no tile any more
	await sync(sandbox);
	await settle();
	assert.equal(Tiles.getTileById('b'), null);
	assert.ok(!('img_b' in browser.store), 'the picture of a tile that left the dial is removed');
});

// The next read of the bookmarks folder (browser.bookmarks.getSubTree) answers what it read only after `between` has
// run and ended: a change of our own that crosses a sync. Answers how often the folder was read since.
const crossNextRead = (sandbox, between) => {
	const bookmarks = sandbox.browser.bookmarks, getSubTree = bookmarks.getSubTree, reads = { count: 0 };
	bookmarks.getSubTree = id => {
		const read = getSubTree(id);
		if (reads.count++ > 0) return read;
		return read.then(async items => { await between(); return items; });
	};
	return reads;
};

test('sync: a tile added or deleted on the dial while a sync reads the folder stays added or deleted; the folder is read again', async () => {
	const sandbox = await setup([bookmark('a'), bookmark('b')]), { app, browser } = sandbox, Tiles = app.Tiles;
	await sync(sandbox);
	let added = null;
	let reads = crossNextRead(sandbox, async () => { added = await Tiles.createBookmark(app.rootFolder, 'https://new.example/', 'New'); });
	await sync(sandbox);
	await settle();
	assert.equal(reads.count, 2, 'what was read before the new bookmark is not used');
	assert.equal(Tiles.getTileById(added.id), added, 'the new tile is the one the dial was answered with, so its picture reaches it');
	assert.deepEqual(cellIds(app.rootFolder), ['a', 'b', added.id]);

	await app.Images.setTileImage(Tiles.getTileById('a'), WEBP_PICTURE);
	browser.bookmarks.removeTree = id => { browser.bookmarks.find('qd').children = browser.bookmarks.find('qd').children.filter(child => child.id !== id); return Promise.resolve(); };
	reads = crossNextRead(sandbox, async () => { Tiles.deleteTile(app.rootFolder, 'a'); await settle(); });
	await sync(sandbox);
	await settle();
	assert.equal(reads.count, 2);
	assert.deepEqual(cellIds(app.rootFolder), ['-', 'b', added.id], 'the deleted tile does not come back');
	assert.equal(Tiles._syncing, undefined, 'not left locked');
});

test('sync: changes of our own that never stop crossing it don\'t keep it reading for ever', async () => {
	const sandbox = await setup([bookmark('a')]), { app } = sandbox, Tiles = app.Tiles;
	let reads = 0;
	const getSubTree = sandbox.browser.bookmarks.getSubTree;
	sandbox.browser.bookmarks.getSubTree = id => { reads++; app.Bookmarks.changesDone++; return getSubTree(id); };
	await sync(sandbox);
	assert.equal(reads, Tiles.READ_AGAIN + 1);
	assert.deepEqual(cellIds(app.rootFolder), ['a'], 'the last read is used');
	assert.equal(Tiles._syncing, undefined, 'not left locked');
});

test('sync called again while running runs once more afterwards, and answers every caller', async () => {
	const sandbox = await setup([bookmark('a')]);
	const finished = [];
	const syncThen = name => sandbox.app.Tiles.sync(sandbox.app.rootFolder, 'Quick Dial').then(() => finished.push(name));
	const first = syncThen('first');
	sandbox.browser.bookmarks.find('qd').children.push(bookmark('b'));
	const second = syncThen('second');
	const third = syncThen('third');
	await Promise.all([first, second, third]);
	assert.deepEqual(plain(finished), ['first', 'second', 'third'], 'all after the second run, in order');
	assert.deepEqual(cellIds(sandbox.app.rootFolder), ['a', 'b']);
	assert.equal(sandbox.app.Tiles._syncing, undefined, 'not left locked');
});

test('a sync asked for while one runs uses its own tree: a tree replaced meanwhile (import, new root) is synced', async () => {
	const sandbox = await setup([bookmark('a')]);
	const first = sandbox.app.Tiles.sync(sandbox.app.rootFolder, 'Quick Dial');
	const replacedTree = { children: [] };
	const second = sandbox.app.Tiles.sync(replacedTree, 'Quick Dial');
	await Promise.all([first, second]);
	assert.equal(replacedTree.id, 'qd');
	assert.deepEqual(cellIds(replacedTree), ['a']);
});

test('sync creates a missing root folder; an absolute root path starts at the top', async () => {
	const sandbox = await setup();
	sandbox.app.settings.grid.root = '/menu/Dial/Sub';
	await sync(sandbox);
	const dialFolder = sandbox.browser.bookmarks.find('menu________').children.find(child => child.title === 'Dial');
	assert.ok(dialFolder && dialFolder.children[0].title === 'Sub');
	assert.equal(sandbox.app.rootFolder.id, dialFolder.children[0].id);
});

test('finding tiles: by path, by id, with parents', async () => {
	const sameNameBookmark = { ...bookmark('w'), title: 'Work' }; // before the folder: a path names folders only
	const sandbox = await setup([bookmark('a'), sameNameBookmark, bookmarkFolder('f', 'Work', [bookmarkFolder('g', 'Tools', [bookmark('t')])])]);
	await sync(sandbox);
	const Tiles = sandbox.app.Tiles, root = sandbox.app.rootFolder;
	root.children.unshift({ ...EMPTY_CELL }); // a gap has no title: never a folder named "undefined"
	assert.equal(Tiles.getFolder(root, 'undefined/'), null);
	assert.equal(Tiles.getFolder(root, 'Work/').id, 'f');
	assert.equal(Tiles.getFolder(root, '').id, 'qd');
	assert.equal(Tiles.getFolder(root, '/').id, 'qd');
	assert.equal(Tiles.getFolder(root, 'Work/Tools/').id, 'g');
	assert.equal(Tiles.getFolder(root, 'Nope/'), null);
	assert.equal(Tiles.getChildTile(root, 'f').title, 'Work');
	assert.equal(Tiles.getChildTile(root, 'x'), null);
	assert.equal(Tiles.getTileById('t').title, 'T');
	assert.deepEqual(plain(Tiles.getTileWithParents('t').map(each => each.id)), ['qd', 'f', 'g', 't']);
	assert.equal(Tiles.getTileById('zzz'), null);
	assert.equal(Tiles.getTileById(undefined), null, 'no id: not the gap, which has none');
	assert.equal(Tiles.getChildTile(root, undefined), null);
	assert.equal(Tiles.getTileWithParents(null), null);
});

test('moveTile: the tile, found by id, swaps cells with another, growing the folder if needed, never leaving a gap at the end', () => {
	const sandbox = loadBackground();
	sandbox.app.settings = sandbox.app.Settings.defaults();
	const Tiles = sandbox.app.Tiles, folder = { children: [{ id: 'a', type: TileType.bookmark }, { id: 'b', type: TileType.bookmark }, { ...EMPTY_CELL }] };
	assert.equal(Tiles.moveTile(folder, 'a', 1), true);
	assert.deepEqual(cellIds(folder), ['b', 'a'], 'the gap at the end is trimmed');
	Tiles.moveTile(folder, 'b', 5);
	assert.deepEqual(cellIds(folder), ['-', 'a', '-', '-', '-', 'b']);
	Tiles.moveTile(folder, 'b', 0);
	assert.deepEqual(cellIds(folder), ['b', 'a']);
});

test('moveTile refuses, changing nothing, a tile not in the folder and a cell the dial can\'t show', () => {
	const sandbox = loadBackground();
	sandbox.app.settings = sandbox.app.Settings.defaults();
	sandbox.app.settings.grid.rows = 2;
	sandbox.app.settings.grid.columns = 3; // 6 cells a page: the last cell a tile can go to is 8 (3 cells + 6 - 1)
	const Tiles = sandbox.app.Tiles, folder = { children: [{ id: 'a', type: TileType.bookmark }, { ...EMPTY_CELL }, { id: 'b', type: TileType.bookmark }] };
	const refused = [[undefined, 0, 'no tile (a gap has no id)'], ['gone', 0, 'a tile not in the folder'], ['a', -1, 'before the first cell'],
		['a', 1.5, 'not a whole number'], ['a', '1', 'text'], ['a', NaN, 'not a number'], ['a', 9, 'past the page after the folder'], ['a', 1e9, 'far past it']];
	for (const [id, newIndex, why] of refused) {
		assert.equal(Tiles.moveTile(folder, id, newIndex), false, why);
		assert.deepEqual(cellIds(folder), ['a', '-', 'b'], why + ': nothing changed');
	}
	assert.equal(Tiles.moveTile(folder, 'a', 8), true, 'the last cell of the next page');
	assert.deepEqual(cellIds(folder), ['-', '-', 'b', '-', '-', '-', '-', '-', 'a']);
});

test('a folder\'s own rows and columns: set, kept by a sync and by other changes, removed with null; a bookmark has none', async () => {
	const sandbox = await setup([bookmark('a'), bookmarkFolder('f', 'F', [bookmark('c')])]);
	await sync(sandbox);
	const Tiles = sandbox.app.Tiles, folder = Tiles.getTileById('f'), ownGrid = { rows: 8, columns: 12 };
	await Tiles.updateTile(folder, { grid: ownGrid });
	await Tiles.updateTile(folder, { imageMode: 1 });
	await sync(sandbox);
	assert.deepEqual(plain(Tiles.getTileById('f').grid), ownGrid);
	assert.equal(Tiles.getTileById('f').imageMode, 1);
	await Tiles.updateTile(folder, { grid: null });
	assert.equal('grid' in folder, false, 'back to those of the settings');
	await Tiles.updateTile(Tiles.getTileById('a'), { grid: ownGrid });
	assert.equal('grid' in Tiles.getTileById('a'), false);
});

test('moveTile: in a folder with its own grid, the last cell follows its own rows and columns', () => {
	const sandbox = loadBackground();
	sandbox.app.settings = sandbox.app.Settings.defaults();
	sandbox.app.settings.grid.rows = sandbox.app.settings.grid.columns = 2;
	const Tiles = sandbox.app.Tiles, folder = { grid: { rows: 1, columns: 6 }, children: [{ id: 'a', type: TileType.bookmark }] };
	assert.equal(Tiles.moveTile(folder, 'a', 7), false, 'past the page after the folder: 1 cell + 6 - 1');
	assert.equal(Tiles.moveTile(folder, 'a', 6), true, 'a cell the 2 x 2 grid of the settings would not have');
});

test('new bookmarks and folders go into the first gap, else at the end; the event of our own change is not heard', async () => {
	const sandbox = await setup([bookmark('a')]);
	await sync(sandbox);
	const Tiles = sandbox.app.Tiles, root = sandbox.app.rootFolder;
	sandbox.app.Bookmarks.initListener();
	root.children.push({ ...EMPTY_CELL }, bookmark('z'));
	const created = await Tiles.createBookmark(root, 'example.com', '');
	assert.equal(created.url, 'https://example.com', 'https:// as New bookmark adds it (QDCommon.toAddress)');
	assert.equal(created.title, '');
	assert.deepEqual(cellIds(root), ['a', created.id, 'z']);
	const folder = await Tiles.createFolder(root, 'New');
	assert.deepEqual(plain(folder.children), []);
	assert.equal(root.children[3].id, folder.id);
	assert.ok(sandbox.browser.bookmarks.onCreated.listeners.has(sandbox.app.Bookmarks._onCreated), 'listening again afterwards');
	const ownScheme = await Tiles.createBookmark(root, 'about:config', 'Config');
	assert.equal(ownScheme.url, 'about:config', 'an address with its own scheme keeps it');
	const creations = () => sandbox.browser.calls.filter(call => call[0] === 'create').length;
	const before = creations();
	assert.equal(await Tiles.createBookmark(root, 'javascript:alert(1)', 'Script'), null, 'an address a tile can\'t have: no bookmark');
	assert.equal(creations(), before);
});

test('deleteTile: a gap in the middle, nothing at the end; its bookmark and pictures go', async () => {
	const sandbox = await setup([bookmark('a'), bookmark('b'), bookmark('c')]);
	await sync(sandbox);
	await sandbox.app.Images.setTileImage(sandbox.app.rootFolder.children[1], WEBP_PICTURE);
	sandbox.app.Tiles.deleteTile(sandbox.app.rootFolder, 'b');
	assert.deepEqual(cellIds(sandbox.app.rootFolder), ['a', '-', 'c']);
	sandbox.app.Tiles.deleteTile(sandbox.app.rootFolder, 'c');
	assert.deepEqual(cellIds(sandbox.app.rootFolder), ['a']);
	await settle();
	assert.ok(!('img_b' in sandbox.browser.store));
	assert.deepEqual(plain(sandbox.browser.calls.filter(call => call[0] === 'removeTree')), [['removeTree', 'b'], ['removeTree', 'c']]);
});

test('deleteTile: an id that is not a tile of the folder removes nothing, not even a bookmark elsewhere', async () => {
	const sandbox = await setup([bookmark('a'), bookmarkFolder('f', 'F', [bookmark('c')])]);
	await sync(sandbox);
	const Tiles = sandbox.app.Tiles, root = sandbox.app.rootFolder;
	root.children.splice(1, 0, { ...EMPTY_CELL });
	assert.equal(Tiles.deleteTile(root, 'c'), false, 'a tile of another folder');
	assert.equal(Tiles.deleteTile(root, 'elsewhere'), false, 'a bookmark outside the dial');
	assert.equal(Tiles.deleteTile(root, undefined), false, 'no id: not the gap');
	await settle();
	assert.deepEqual(cellIds(root), ['a', '-', 'f']);
	assert.deepEqual(plain(sandbox.browser.calls.filter(call => call[0] === 'removeTree')), []);
	assert.equal(Tiles.deleteTile(root.children[2], 'c'), true, 'in its own folder');
	assert.deepEqual(plain(sandbox.browser.calls.filter(call => call[0] === 'removeTree')), [['removeTree', 'c']]);
});

test('sync: bookmarks that can\'t be read leave the tree as it is, unlocked; the next sync catches up', async () => {
	const sandbox = await setup([bookmark('a')]);
	await sync(sandbox);
	const bookmarksApi = sandbox.browser.bookmarks, workingGetSubTree = bookmarksApi.getSubTree;
	bookmarksApi.getSubTree = () => Promise.reject(new Error('busy'));
	bookmarksApi.find('qd').children.push(bookmark('b'));
	assert.equal(await sandbox.app.Bookmarks.load('Quick Dial'), null, 'Bookmarks.load resolves with null, never rejects');
	await sync(sandbox);
	assert.deepEqual(cellIds(sandbox.app.rootFolder), ['a']);
	assert.equal(sandbox.app.Tiles._syncing, undefined);
	bookmarksApi.getSubTree = workingGetSubTree;
	await sync(sandbox);
	assert.deepEqual(cellIds(sandbox.app.rootFolder), ['a', 'b']);
});

test('a sync that fails still ends, and so does one waiting for it: a root path that is not text, a load that throws', async () => {
	const sandbox = await setup([bookmark('a')]);
	await sync(sandbox);
	const { Tiles, Bookmarks } = sandbox.app, workingLoad = Bookmarks.load;
	const logged = [];
	sandbox.console = { ...console, error: (...args) => logged.push(args) };
	assert.equal(await Bookmarks.load(5), null, 'a root path that is not text: null, as for bookmarks that can\'t be read');
	await Tiles.sync(sandbox.app.rootFolder, 5);
	assert.equal(Tiles._syncing, undefined, 'not left locked');
	Bookmarks.load = () => Promise.reject(new Error('broken'));
	const failing = Tiles.sync(sandbox.app.rootFolder, 'Quick Dial');
	const waiting = Tiles.sync(sandbox.app.rootFolder, 'Quick Dial'); // asked for while the first runs
	await Promise.all([failing, waiting]);
	assert.equal(Tiles._syncing, undefined, 'not left locked by a load that rejects');
	assert.equal(logged.length, 2, 'each failure logged');
	Bookmarks.load = workingLoad;
	sandbox.browser.bookmarks.find('qd').children.push(bookmark('b'));
	await sync(sandbox);
	assert.deepEqual(cellIds(sandbox.app.rootFolder), ['a', 'b'], 'the next sync runs');
});

test('a burst of bookmark events syncs once more for all of them and tells the pages once, after the last', async () => {
	const sandbox = await setup([bookmark('a')]);
	await sync(sandbox);
	const { Bookmarks, Messages } = sandbox.app, folder = sandbox.browser.bookmarks.find('qd');
	const told = [];
	Messages.broadcast = cmd => { told.push([cmd, cellIds(sandbox.app.rootFolder)]); };
	for (const id of ['b', 'c', 'd']) { // three bookmarks created one after the other, as when a folder is pasted
		folder.children.push(bookmark(id));
		Bookmarks._onCreated(id, { parentId: 'qd' });
	}
	await settle();
	assert.deepEqual(told, [[Messages.Commands.tilesChanged, ['a', 'b', 'c', 'd']]], 'once, with every tile there');
	folder.children.push(bookmark('e'));
	Bookmarks._onCreated('e', { parentId: 'qd' });
	await settle();
	assert.equal(told.length, 2, 'a later event tells them again');
});
