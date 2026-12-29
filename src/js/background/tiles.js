// Quick Dial NG — background page: the tree of tiles (app.rootFolder), kept in sync with the Quick Dial
// bookmarks folder. A tile is a bookmark, a folder or a gap; a folder is a tile with children: its cells in order, with
// { type: empty } for the gaps.
/**
 * @typedef {object} Tile
 * @property {string} [id] bookmark id (none for an empty cell)
 * @property {number} type one of QDCommon.TileType
 * @property {string} [title]
 * @property {string} [url] bookmarks only
 * @property {Tile[]} [children] folders only
 * @property {string} [image] '1': picture stored (see images.js), '0': none could be made
 * @property {number} [imageMode] how the picture fills the tile (QDCommon.applyImageMode); none: the default
 * @property {number} [imageSource] where the picture comes from (QDCommon.ImageSource); none: a screenshot of the page
 * @property {GridSize} [grid] a folder's own rows and columns (QDCommon.gridSize); none: those of Settings
 * @property {boolean} [titleLocked] Refresh and Capture keep the title
 * @property {boolean} [imageLocked] ...and the picture
 */
app.Tiles = {};

/** Brings the tree under `folder` in line with the bookmarks folder at rootPath, then saves it. Resolves once done;
 * when the bookmarks can't be read, the tree is left as it is. A sync asked for while one runs waits for it, then one
 * more runs with the latest arguments (an import or a new root may have replaced the tree meanwhile), and every
 * caller's promise resolves after that one, in the order they asked.
 * @param {Tile} folder @param {string} rootPath @returns {Promise<void>} */
app.Tiles.sync = function(folder, rootPath){
	return new Promise(resolve => {
		if(app.Tiles._syncing){
			const queued = app.Tiles._queued || (app.Tiles._queued = { waiting: [] });
			queued.folder = folder;
			queued.rootPath = rootPath;
			queued.waiting.push(resolve);
			return;
		}
		app.Tiles._runSync(folder, rootPath, [resolve]);
	});
};
app.Tiles.READ_AGAIN = 3; // How often a sync reads the folder again because a change of our own crossed it
// A sync that fails still ends: the next one (and every caller waiting) must not wait for it forever.
// waiting: the resolve functions of the callers so far; readsLeft: how often it may still read the folder again
app.Tiles._runSync = function(folder, rootPath, waiting, readsLeft = app.Tiles.READ_AGAIN){
	app.Tiles._syncing = true;
	let loaded = false;
	const changesDone = app.Bookmarks.changesDone;
	Promise.resolve().then(() => app.Bookmarks.load(rootPath)).then(bookmarkItem => {
		// A change of our own (a new tile, a deleted one, a new address) under way, or made while the folder was read:
		// what was read is behind the tree or ahead of it. Used, it would drop the new tile with its picture, or bring
		// the deleted one back, until some later sync. The folder is read again instead.
		if(readsLeft > 0 && (app.Bookmarks.isChanging() || app.Bookmarks.changesDone != changesDone)){
			const queued = app.Tiles._queued || (app.Tiles._queued = { folder, rootPath, waiting: [] });
			queued.readsLeft = readsLeft - 1;
			return;
		}
		loaded = !!bookmarkItem;
		if(loaded) app.Tiles._syncTile(folder, bookmarkItem, app.Tiles._takeMoved(folder, bookmarkItem));
	}).catch(e => console.error('Quick Dial NG: bookmark sync failed', e)).then(() => {
		const next = app.Tiles._queued;
		if(next){ // Asked for meanwhile: that one saves, and answers everyone
			delete app.Tiles._queued;
			app.Tiles._runSync(next.folder, next.rootPath, waiting.concat(next.waiting), next.readsLeft);
			return;
		}
		delete app.Tiles._syncing;
		try {
			if(loaded) app.Tiles.save();
		} finally {
			for(const resolve of waiting) resolve();
		}
	});
};
// The tiles whose bookmark is in another folder of the tree now (moved in the browser's bookmarks: the dial itself
// only swaps cells), by bookmark id, each taken out of its old folder, where it leaves a gap. _syncChildren puts them
// into their new folder, so a moved tile keeps its picture, its locks and, for a folder, its tiles: without this the
// old folder saw a bookmark gone and removed its picture, and the new folder saw a new bookmark.
app.Tiles._takeMoved = function(folder, bookmarkItem){
	const TileType = QDCommon.TileType;
	const folderIds = new Map(); // bookmark id -> the id of the folder it is in now
	const readFolder = bookmarkFolder => {
		for(const child of bookmarkFolder.children || []){
			if(child.type != 'bookmark' && child.type != 'folder') continue;
			folderIds.set(child.id, bookmarkFolder.id);
			readFolder(child);
		}
	};
	readFolder(bookmarkItem);
	const moved = new Map();
	const takeFrom = (parent, folderId) => {
		const children = parent.children || [];
		for(let i = 0; i < children.length; i++){
			const child = children[i];
			if(!child || child.type == TileType.empty) continue;
			if(folderIds.has(child.id) && folderIds.get(child.id) != folderId){
				moved.set(child.id, child);
				children[i] = { type: TileType.empty };
			}
			if(child.type == TileType.folder) takeFrom(child, child.id);
		}
	};
	takeFrom(folder, bookmarkItem.id); // The root tile has no id before its first sync
	return moved;
};
// Copies a bookmark (or folder, with its contents) onto its tile; separators never get here (_syncChildren).
// moved: the tiles to put into their new folders (_takeMoved)
app.Tiles._syncTile = function(tile, bookmarkItem, moved){
	const TileType = QDCommon.TileType;
	tile.id = bookmarkItem.id;
	tile.title = bookmarkItem.title;
	switch(bookmarkItem.type){
		case 'bookmark':
			tile.type = TileType.bookmark;
			if(!QDCommon.isSameAddress(tile.url, bookmarkItem.url)){
				app.Images.setTileImage(tile, null); // An icon or a letter tile is made again for the new address; a screenshot replaces the user's picture
				delete tile.imageLocked; // Nothing is left to keep
			}
			tile.url = bookmarkItem.url;
			break;
		case 'folder':
			tile.type = TileType.folder;
			app.Tiles._syncChildren(tile, bookmarkItem.children || [], moved); // A folder just created has no children list
			break;
	}
};
// A folder's cells after its bookmarks changed: a tile keeps its cell, a bookmark that is gone leaves a gap
// (none at the end), and new bookmarks fill the gaps first, then go at the end. Separators get no cell: one that
// had a cell (and kept its id there) took it back from the new bookmark that filled it, on every sync. A bookmark
// moved here from another folder is new to this one, and brings its tile along (moved, see _takeMoved).
app.Tiles._syncChildren = function(folder, bookmarkItems, moved){
	const TileType = QDCommon.TileType;
	const bookmarks = bookmarkItems.filter(child => child.type == 'bookmark' || child.type == 'folder');
	const bookmarkIds = new Set(bookmarks.map(child => child.id));
	const gaps = []; // Gaps, in order
	if(!folder.children) folder.children = [];
	const children = folder.children;
	for(let i = children.length - 1; i >= 0; i--){
		// A gap is { type: empty } and nothing else: a separator's old cell (stored before) had its id, title, even a url
		if(!children[i] || (children[i].type == TileType.empty && children[i].id != null)) children[i] = { type: TileType.empty };
		if(children[i].type == TileType.empty){
			gaps.unshift(children[i]);
		} else if(!bookmarkIds.has(children[i].id)){ // Bookmark gone: its cell becomes a gap
			app.Images.removeTree(children[i]);
			if(i < children.length - 1){
				children[i] = { type: TileType.empty };
				gaps.unshift(children[i]);
			} else {
				children.pop();
			}
		}
	}
	const byId = new Map();
	for(const child of children) if(child.id && !byId.has(child.id)) byId.set(child.id, child);
	for(const child of bookmarks){
		let childTile = byId.get(child.id);
		if(!childTile){
			childTile = moved.get(child.id) || {}; // Its tile from the other folder, if it was moved
			const gap = gaps.shift();
			if(gap) children[children.indexOf(gap)] = childTile;
			else children.push(childTile);
		}
		app.Tiles._syncTile(childTile, child, moved);
	}
	app.Tiles.trimEmpty(folder); // A gap left before a bookmark gone from the end is at the end now
};
app.Tiles.save = function(){ // The tree is saved with the settings (see Store.save)
	return app.Store.save();
};

/** The folder at a path like "Work/Tools/" below `folder`: only folders count, not a bookmark of the same name
 * (nor an empty cell, which has no title). @param {Tile} folder @param {string} path @returns {Tile|null} */
app.Tiles.getFolder = (folder, path) => QDCommon.folderAt(folder, path);
app.Tiles.getChildTile = function(folder, id){ // A folder's tile by id; no id finds nothing (a gap has none)
	if(id == null) return null;
	return folder.children.find(child => child.id == id) || null;
};
/** @param {string} id @returns {Tile|null} */
app.Tiles.getTileById = function(id){
	const tiles = app.Tiles.getTileWithParents(id);
	return tiles ? tiles[tiles.length - 1] : null;
};
/** [root, ..., tile], or null; also for no id (a gap has none). @param {string} id @returns {Tile[]|null} */
app.Tiles.getTileWithParents = function(id){
	if(id == null) return null;
	const find = tile => {
		if(tile.id == id) return [tile];
		for(const child of tile.children || []){
			const path = find(child);
			if(path) return [tile, ...path];
		}
		return null;
	};
	return find(app.rootFolder);
};

/**
 * @typedef {object} TileChanges what the Properties page sends; a field left out is kept
 * @property {string} [title]
 * @property {string} [url]
 * @property {string|null} [image] data URL or url(...) of a picture, '0' or none (see Images.setTileImage)
 * @property {number} [imageMode] QDCommon.ImageMode.inherit: back to the default
 * @property {number} [imageSource] where the picture comes from (QDCommon.ImageSource), set with the picture
 * @property {GridSize|null} [grid] folders only: rows and columns of its own; null: those of Settings
 * @property {boolean} [capturePage] take a screenshot of the page once saved (Page chosen as the picture's source)
 * @property {boolean} [titleLocked]
 * @property {boolean} [imageLocked]
 */
/** Changes from the Properties page. A new address goes to the bookmark first: the tile takes it only once Firefox has
 * (else the next sync would bring the old one back, and the picture would be gone), then gets its title and picture
 * (see TilePictures.refresh); `onAddressTaken` runs then, so the pages can show the tile loading. An address that is not
 * one a tile can have (QDCommon.toAddress) is left out. Resolves once the bookmark is updated too, and the page captured
 * when asked. @param {Tile} tile @param {TileChanges} value @param {function} [onAddressTaken] @returns {Promise<void>} */
app.Tiles.updateTile = async function(tile, value, onAddressTaken){
	const TileType = QDCommon.TileType;
	if(!value) return;
	const setPicture = async () => {
		if(value.image === undefined) return; // Left out: the picture (and where it comes from) stays as it is
		const stored = await app.Images.setTileImage(tile, value.image); // Refused by storage: as it was
		if(stored && value.imageSource != null) app.Tiles._setImageSource(tile, value.imageSource);
	};
	if(value.title) tile.title = value.title;
	if(value.titleLocked != null) tile.titleLocked = value.titleLocked;
	if(value.imageLocked != null){
		tile.imageLocked = value.imageLocked;
		await setPicture();
	} else if(tile.imageLocked != true){
		await setPicture();
	}
	if(value.imageMode != null) app.Tiles._setImageMode(tile, value.imageMode);
	if(value.grid !== undefined) app.Tiles.setOwnGrid(tile, value.grid);
	app.Tiles.save();
	const url = tile.type == TileType.bookmark && value.url ? QDCommon.toAddress(value.url) : null;
	if(!url || url == tile.url || !await app.Tiles._moveTo(tile, url, onAddressTaken)) await app.Bookmarks.update(tile.id, { title: tile.title });
	if(value.capturePage && tile.type == TileType.bookmark) await app.TilePictures.capturePage(tile);
};
// A tile's new address (updateTile): resolves with false when Firefox refused it, else once the tile has its title and
// picture from there.
app.Tiles._moveTo = async function(tile, url, onAddressTaken){
	if(!await app.Bookmarks.update(tile.id, { title: tile.title, url })) return false;
	tile.url = url;
	app.Tiles.save();
	const refreshed = app.TilePictures.refresh(tile); // The bookmark then gets the site's title (TilePictures._saved)
	if(onAddressTaken) onAddressTaken();
	await refreshed;
	return true;
};
// What a tile keeps only when it differs from the default, which is not stored:
app.Tiles._setImageMode = function(tile, mode){ // how its picture fills it; the default is "Default" (inherit)
	if(mode == QDCommon.ImageMode.inherit) delete tile.imageMode;
	else tile.imageMode = mode;
};
app.Tiles._setImageSource = function(tile, source){ // where its picture comes from; the default is a screenshot of the page
	if(source == QDCommon.ImageSource.page) delete tile.imageSource;
	else tile.imageSource = source;
};
/** ...and a folder's own rows and columns, within their limits. The default is those of Settings: anything that is no
 * size (null) brings them back. A bookmark never has any. @param {Tile} tile @param {any} size */
app.Tiles.setOwnGrid = function(tile, size){
	const grid = tile.type == QDCommon.TileType.folder ? QDCommon.cleanGridSize(size) : null;
	if(grid) tile.grid = grid;
	else delete tile.grid;
};
/** Drag and drop: the tile `id` swaps cells with the one at newIndex (a gap, or a cell past the end, on the dial's last
 * page). The tile is found by id, so a sync meanwhile can't make it swap another one. Answers false, changing nothing,
 * when the tile is not in the folder (any more) or newIndex is not a cell the dial can show.
 * @param {Tile} folder @param {string} id @param {number} newIndex @returns {boolean} */
app.Tiles.moveTile = function(folder, id, newIndex){
	const children = folder.children;
	const index = id == null ? -1 : children.findIndex(child => child.id == id);
	const { rows, columns } = QDCommon.gridSize(app.settings.grid, folder);
	const cellsPerPage = rows * columns || 1; // A page more than the folder fills, at most
	if(index < 0 || !Number.isInteger(newIndex) || newIndex < 0 || newIndex >= children.length + cellsPerPage) return false;
	while(newIndex >= children.length) children.push({ type: QDCommon.TileType.empty });
	[children[index], children[newIndex]] = [children[newIndex], children[index]];
	app.Tiles.trimEmpty(folder);
	app.Tiles.save();
	return true;
};
app.Tiles.trimEmpty = function(folder){ // No gaps at the end of a folder
	const children = folder.children;
	while(children.length && children[children.length - 1].type == QDCommon.TileType.empty) children.pop();
};
app.Tiles._place = function(folder, newTile){ // Into the first gap, or at the end
	const TileType = QDCommon.TileType;
	const gap = folder.children.findIndex(child => child.type == TileType.empty);
	if(gap >= 0) folder.children[gap] = newTile;
	else folder.children.push(newTile);
	app.Tiles.save();
};
/** New bookmark in a folder. Resolves with its tile, or null when the bookmark could not be created (an address a tile
 * can't have, see QDCommon.toAddress, or one Firefox refused). @param {Tile} folder @param {string} url @param {string} title @returns {Promise<Tile|null>} */
app.Tiles.createBookmark = function(folder, url, title){
	const fullUrl = QDCommon.toAddress(url); // "example.com" gets https://; "about:config" keeps its own scheme
	if(!fullUrl) return Promise.resolve(null);
	return app.Bookmarks.quietly('onCreated', () => browser.bookmarks.create({ parentId: folder.id, title: title || fullUrl, url: fullUrl })).then(bookmarkItem => {
		const newTile = { id: bookmarkItem.id, type: QDCommon.TileType.bookmark, url: fullUrl, title };
		app.Tiles._place(folder, newTile);
		return newTile;
	}, () => null);
};
/** New folder in a folder. Resolves with its tile, or null when the folder could not be created.
 * @param {Tile} folder @param {string} name @returns {Promise<Tile|null>} */
app.Tiles.createFolder = function(folder, name){
	return app.Bookmarks.quietly('onCreated', () => browser.bookmarks.create({ parentId: folder.id, title: name })).then(bookmarkItem => {
		const newTile = { id: bookmarkItem.id, type: QDCommon.TileType.folder, title: name, children: [] };
		app.Tiles._place(folder, newTile);
		return newTile;
	}, () => null);
};
/** Delete a tile and its bookmark (or folder). Answers false, removing nothing, when the tile is not in the folder: the
 * id alone could name any bookmark the user has. @param {Tile} folder @param {string} id @returns {boolean} */
app.Tiles.deleteTile = function(folder, id){
	const i = id == null ? -1 : folder.children.findIndex(child => child.id == id);
	if(i < 0) return false;
	app.Images.removeTree(folder.children[i]);
	folder.children[i] = { type: QDCommon.TileType.empty };
	app.Tiles.trimEmpty(folder);
	app.Tiles.save();
	app.Bookmarks.quietly('onRemoved', () => browser.bookmarks.removeTree(id)).catch(() => {});
	return true;
};

