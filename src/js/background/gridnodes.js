// Quick Dial NG — background page: the tree of tiles (app.node), kept in sync with the Quick Dial
// bookmarks folder. A folder's children are its cells in order, with { type: empty } for gaps.
/**
 * @typedef {object} GridNode
 * @property {string} [id] bookmark id (none for an empty cell)
 * @property {number} type one of QDCommon.NodeType
 * @property {string} [title]
 * @property {string} [url] bookmarks only
 * @property {GridNode[]} [children] folders only
 * @property {string} [image] '1': picture stored (see images.js), '0': none could be made
 * @property {number} [imageMode] how the picture fills the tile (dial.applyImageMode); none: the default
 * @property {number} [imageSource] where the picture comes from (QDCommon.ImageSource); none: a screenshot of the page
 * @property {GridSize} [grid] a folder's own rows and columns (QDCommon.gridSize); none: those of Settings
 * @property {boolean} [titleLocked] Refresh and Capture keep the title
 * @property {boolean} [imageLocked] ...and the picture
 */
app.GridNodes = {};

/** Brings the tree under gridNode in line with the bookmarks folder at rootPath, then saves it. Resolves once done;
 * when the bookmarks can't be read, the tree is left as it is. A sync asked for while one runs waits for it, then one
 * more runs with the latest arguments (an import or a new root may have replaced the tree meanwhile), and every
 * caller's promise resolves after that one, in the order they asked.
 * @param {GridNode} gridNode @param {string} rootPath @returns {Promise<void>} */
app.GridNodes.sync = function(gridNode, rootPath){
	return new Promise(resolve => {
		if(app.GridNodes._syncing){
			const queued = app.GridNodes._queued || (app.GridNodes._queued = { waiting: [] });
			queued.gridNode = gridNode;
			queued.rootPath = rootPath;
			queued.waiting.push(resolve);
			return;
		}
		app.GridNodes._runSync(gridNode, rootPath, [resolve]);
	});
};
app.GridNodes.READ_AGAIN = 3; // How often a sync reads the folder again because a change of our own crossed it
// A sync that fails still ends: the next one (and every caller waiting) must not wait for it forever.
// waiting: the resolve functions of the callers so far; readsLeft: how often it may still read the folder again
app.GridNodes._runSync = function(gridNode, rootPath, waiting, readsLeft = app.GridNodes.READ_AGAIN){
	app.GridNodes._syncing = true;
	let loaded = false;
	const changesDone = app.Bookmarks.changesDone;
	Promise.resolve().then(() => app.Bookmarks.load(rootPath)).then(bookmarkItem => {
		// A change of our own (a new tile, a deleted one, a new address) under way, or made while the folder was read:
		// what was read is behind the tree or ahead of it. Used, it would drop the new tile with its picture, or bring
		// the deleted one back, until some later sync. The folder is read again instead.
		if(readsLeft > 0 && (app.Bookmarks.isChanging() || app.Bookmarks.changesDone != changesDone)){
			const queued = app.GridNodes._queued || (app.GridNodes._queued = { gridNode, rootPath, waiting: [] });
			queued.readsLeft = readsLeft - 1;
			return;
		}
		loaded = !!bookmarkItem;
		if(loaded) app.GridNodes._syncNode(gridNode, bookmarkItem, app.GridNodes._takeMoved(gridNode, bookmarkItem));
	}).catch(e => console.error('Quick Dial NG: bookmark sync failed', e)).then(() => {
		const next = app.GridNodes._queued;
		if(next){ // Asked for meanwhile: that one saves, and answers everyone
			delete app.GridNodes._queued;
			app.GridNodes._runSync(next.gridNode, next.rootPath, waiting.concat(next.waiting), next.readsLeft);
			return;
		}
		delete app.GridNodes._syncing;
		try {
			if(loaded) app.GridNodes.save();
		} finally {
			for(const resolve of waiting) resolve();
		}
	});
};
// The tiles whose bookmark is in another folder of the tree now (moved in the browser's bookmarks: the dial itself
// only swaps cells), by bookmark id, each taken out of its old folder, where it leaves a gap. _syncChildren puts them
// into their new folder, so a moved tile keeps its picture, its locks and, for a folder, its tiles: without this the
// old folder saw a bookmark gone and removed its picture, and the new folder saw a new bookmark.
app.GridNodes._takeMoved = function(gridNode, bookmarkItem){
	const NodeType = QDCommon.NodeType;
	const folderIds = new Map(); // bookmark id -> the id of the folder it is in now
	const readFolder = folder => {
		for(const child of folder.children || []){
			if(child.type != 'bookmark' && child.type != 'folder') continue;
			folderIds.set(child.id, folder.id);
			readFolder(child);
		}
	};
	readFolder(bookmarkItem);
	const moved = new Map();
	const takeFrom = (folderNode, folderId) => {
		const children = folderNode.children || [];
		for(let i = 0; i < children.length; i++){
			const child = children[i];
			if(!child || child.type == NodeType.empty) continue;
			if(folderIds.has(child.id) && folderIds.get(child.id) != folderId){
				moved.set(child.id, child);
				children[i] = { type: NodeType.empty };
			}
			if(child.type == NodeType.folder) takeFrom(child, child.id);
		}
	};
	takeFrom(gridNode, bookmarkItem.id); // The root tile has no id before its first sync
	return moved;
};
// Copies a bookmark (or folder, with its contents) onto its node; separators never get here (_syncChildren).
// moved: the tiles to put into their new folders (_takeMoved)
app.GridNodes._syncNode = function(gridNode, bookmarkItem, moved){
	const NodeType = QDCommon.NodeType;
	gridNode.id = bookmarkItem.id;
	gridNode.title = bookmarkItem.title;
	switch(bookmarkItem.type){
		case 'bookmark':
			gridNode.type = NodeType.bookmark;
			if(gridNode.url != bookmarkItem.url){
				gridNode.url = bookmarkItem.url;
				app.Images.setNodeImage(gridNode, null); // An icon or a letter tile is made again for the new address; a screenshot replaces the user's picture
				delete gridNode.imageLocked; // Nothing is left to keep
			}
			break;
		case 'folder':
			gridNode.type = NodeType.folder;
			app.GridNodes._syncChildren(gridNode, bookmarkItem.children || [], moved); // A folder just created has no children list
			break;
	}
};
// A folder's cells after its bookmarks changed: a tile keeps its cell, a bookmark that is gone leaves a gap
// (none at the end), and new bookmarks fill the gaps first, then go at the end. Separators get no cell: one that
// had a cell (and kept its id there) took it back from the new bookmark that filled it, on every sync. A bookmark
// moved here from another folder is new to this one, and brings its tile along (moved, see _takeMoved).
app.GridNodes._syncChildren = function(gridNode, bookmarkItems, moved){
	const NodeType = QDCommon.NodeType;
	const bookmarks = bookmarkItems.filter(child => child.type == 'bookmark' || child.type == 'folder');
	const bookmarkIds = new Set(bookmarks.map(child => child.id));
	const emptyNodes = []; // Gaps, in order
	if(!gridNode.children) gridNode.children = [];
	const children = gridNode.children;
	for(let i = children.length - 1; i >= 0; i--){
		// A gap is { type: empty } and nothing else: a separator's old cell (stored before) had its id, title, even a url
		if(!children[i] || (children[i].type == NodeType.empty && children[i].id != null)) children[i] = { type: NodeType.empty };
		if(children[i].type == NodeType.empty){
			emptyNodes.unshift(children[i]);
		} else if(!bookmarkIds.has(children[i].id)){ // Bookmark gone: its cell becomes a gap
			app.Images.removeTree(children[i]);
			if(i < children.length - 1){
				children[i] = { type: NodeType.empty };
				emptyNodes.unshift(children[i]);
			} else {
				children.pop();
			}
		}
	}
	const byId = new Map();
	for(const child of children) if(child.id && !byId.has(child.id)) byId.set(child.id, child);
	for(const child of bookmarks){
		let childGridNode = byId.get(child.id);
		if(!childGridNode){
			childGridNode = moved.get(child.id) || {}; // Its tile from the other folder, if it was moved
			const gap = emptyNodes.shift();
			if(gap) children[children.indexOf(gap)] = childGridNode;
			else children.push(childGridNode);
		}
		app.GridNodes._syncNode(childGridNode, child, moved);
	}
	app.GridNodes._trimEmpty(gridNode); // A gap left before a bookmark gone from the end is at the end now
};
app.GridNodes.save = function(){ // The tree is saved with the settings (see Settings.save)
	return app.Settings.save();
};

/** The folder node at a path like "Work/Tools/" below gridNode: only folders count, not a bookmark of the same name
 * (nor an empty cell, which has no title). @param {GridNode} gridNode @param {string} path @returns {GridNode|null} */
app.GridNodes.getNode = function(gridNode, path){
	if(path.length == 0 || path == '/') return gridNode;
	for(const child of gridNode.children || [])
		if(child.type == QDCommon.NodeType.folder && path.startsWith(child.title + '/'))
			return app.GridNodes.getNode(child, path.slice(child.title.length + 1));
	return null;
};
app.GridNodes.getChildNode = function(gridNode, id){ // Child node by id; no id finds nothing (a gap has none)
	if(id == null) return null;
	return gridNode.children.find(child => child.id == id) || null;
};
/** @param {string} id @returns {GridNode|null} */
app.GridNodes.getNodeById = function(id){
	const nodes = app.GridNodes.getNodeWithParents(id);
	return nodes ? nodes[nodes.length - 1] : null;
};
/** [root, ..., node], or null; also for no id (a gap has none). @param {string} id @returns {GridNode[]|null} */
app.GridNodes.getNodeWithParents = function(id){
	if(id == null) return null;
	const find = gridNode => {
		if(gridNode.id == id) return [gridNode];
		for(const child of gridNode.children || []){
			const path = find(child);
			if(path) return [gridNode, ...path];
		}
		return null;
	};
	return find(app.node);
};

/**
 * @typedef {object} NodeChanges what the Properties page sends; a field left out is kept
 * @property {string} [title]
 * @property {string} [url]
 * @property {string|null} [image] data URL or url(...) of a picture, '0' or none (see Images.setNodeImage)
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
 * when asked. @param {GridNode} gridNode @param {NodeChanges} value @param {function} [onAddressTaken] @returns {Promise<void>} */
app.GridNodes.updateNode = async function(gridNode, value, onAddressTaken){
	const NodeType = QDCommon.NodeType;
	if(!value) return;
	const setPicture = async () => {
		if(value.image === undefined) return; // Left out: the picture (and where it comes from) stays as it is
		const stored = await app.Images.setNodeImage(gridNode, value.image); // Refused by storage: as it was
		if(stored && value.imageSource != null) app.GridNodes._setImageSource(gridNode, value.imageSource);
	};
	if(value.title) gridNode.title = value.title;
	if(value.titleLocked != null) gridNode.titleLocked = value.titleLocked;
	if(value.imageLocked != null){
		gridNode.imageLocked = value.imageLocked;
		await setPicture();
	} else if(gridNode.imageLocked != true){
		await setPicture();
	}
	if(value.imageMode != null) app.GridNodes._setImageMode(gridNode, value.imageMode);
	if(value.grid !== undefined) app.GridNodes.setOwnGrid(gridNode, value.grid);
	app.GridNodes.save();
	const url = gridNode.type == NodeType.bookmark && value.url ? QDCommon.toAddress(value.url) : null;
	if(!url || url == gridNode.url || !await app.GridNodes._moveTo(gridNode, url, onAddressTaken)) await app.Bookmarks.update(gridNode.id, { title: gridNode.title });
	if(value.capturePage && gridNode.type == NodeType.bookmark) await app.TilePictures.capturePage(gridNode);
};
// A tile's new address (updateNode): resolves with false when Firefox refused it, else once the tile has its title and
// picture from there.
app.GridNodes._moveTo = async function(gridNode, url, onAddressTaken){
	if(!await app.Bookmarks.update(gridNode.id, { title: gridNode.title, url })) return false;
	gridNode.url = url;
	app.GridNodes.save();
	const refreshed = app.TilePictures.refresh(gridNode); // The bookmark then gets the site's title (TilePictures._saved)
	if(onAddressTaken) onAddressTaken();
	await refreshed;
	return true;
};
// What a tile keeps only when it differs from the default, which is not stored:
app.GridNodes._setImageMode = function(gridNode, mode){ // how its picture fills it; the default is "Default" (inherit)
	if(mode == QDCommon.ImageMode.inherit) delete gridNode.imageMode;
	else gridNode.imageMode = mode;
};
app.GridNodes._setImageSource = function(gridNode, source){ // where its picture comes from; the default is a screenshot of the page
	if(source == QDCommon.ImageSource.page) delete gridNode.imageSource;
	else gridNode.imageSource = source;
};
/** ...and a folder's own rows and columns, within their limits. The default is those of Settings: anything that is no
 * size (null) brings them back. A bookmark never has any. @param {GridNode} gridNode @param {any} size */
app.GridNodes.setOwnGrid = function(gridNode, size){
	const grid = gridNode.type == QDCommon.NodeType.folder ? QDCommon.cleanGridSize(size) : null;
	if(grid) gridNode.grid = grid;
	else delete gridNode.grid;
};
/** Drag and drop: the tile `id` swaps cells with the one at newIndex (a gap, or a cell past the end, on the dial's last
 * page). The tile is found by id, so a sync meanwhile can't make it swap another one. Answers false, changing nothing,
 * when the tile is not in the folder (any more) or newIndex is not a cell the dial can show.
 * @param {GridNode} gridNode @param {string} id @param {number} newIndex @returns {boolean} */
app.GridNodes.setNodeIndex = function(gridNode, id, newIndex){
	const children = gridNode.children;
	const index = id == null ? -1 : children.findIndex(child => child.id == id);
	const { rows, columns } = QDCommon.gridSize(app.settings.grid, gridNode);
	const cellsPerPage = rows * columns || 1; // A page more than the folder fills, at most
	if(index < 0 || !Number.isInteger(newIndex) || newIndex < 0 || newIndex >= children.length + cellsPerPage) return false;
	while(newIndex >= children.length) children.push({ type: QDCommon.NodeType.empty });
	[children[index], children[newIndex]] = [children[newIndex], children[index]];
	app.GridNodes._trimEmpty(gridNode);
	app.GridNodes.save();
	return true;
};
app.GridNodes._trimEmpty = function(gridNode){ // No gaps at the end of a folder
	const children = gridNode.children;
	while(children.length && children[children.length - 1].type == QDCommon.NodeType.empty) children.pop();
};
app.GridNodes._place = function(gridNode, newGridNode){ // Into the first gap, or at the end
	const NodeType = QDCommon.NodeType;
	const gap = gridNode.children.findIndex(child => child.type == NodeType.empty);
	if(gap >= 0) gridNode.children[gap] = newGridNode;
	else gridNode.children.push(newGridNode);
	app.GridNodes.save();
};
/** New bookmark in a folder. Resolves with its node, or null when the bookmark could not be created (an address a tile
 * can't have, see QDCommon.toAddress, or one Firefox refused). @param {GridNode} gridNode @param {string} url @param {string} title @returns {Promise<GridNode|null>} */
app.GridNodes.createBookmark = function(gridNode, url, title){
	const fullUrl = QDCommon.toAddress(url); // "example.com" gets https://; "about:config" keeps its own scheme
	if(!fullUrl) return Promise.resolve(null);
	return app.Bookmarks.quietly('onCreated', () => browser.bookmarks.create({ parentId: gridNode.id, title: title || fullUrl, url: fullUrl })).then(bookmarkItem => {
		const newGridNode = { id: bookmarkItem.id, type: QDCommon.NodeType.bookmark, url: fullUrl, title };
		app.GridNodes._place(gridNode, newGridNode);
		return newGridNode;
	}, () => null);
};
/** New folder in a folder. Resolves with its node, or null when the folder could not be created.
 * @param {GridNode} gridNode @param {string} name @returns {Promise<GridNode|null>} */
app.GridNodes.createFolder = function(gridNode, name){
	return app.Bookmarks.quietly('onCreated', () => browser.bookmarks.create({ parentId: gridNode.id, title: name })).then(bookmarkItem => {
		const newGridNode = { id: bookmarkItem.id, type: QDCommon.NodeType.folder, title: name, children: [] };
		app.GridNodes._place(gridNode, newGridNode);
		return newGridNode;
	}, () => null);
};
/** Delete a tile and its bookmark (or folder). Answers false, removing nothing, when the tile is not in the folder: the
 * id alone could name any bookmark the user has. @param {GridNode} gridNode @param {string} id @returns {boolean} */
app.GridNodes.deleteNode = function(gridNode, id){
	const i = id == null ? -1 : gridNode.children.findIndex(child => child.id == id);
	if(i < 0) return false;
	app.Images.removeTree(gridNode.children[i]);
	gridNode.children[i] = { type: QDCommon.NodeType.empty };
	app.GridNodes._trimEmpty(gridNode);
	app.GridNodes.save();
	app.Bookmarks.quietly('onRemoved', () => browser.bookmarks.removeTree(id)).catch(() => {});
	return true;
};

