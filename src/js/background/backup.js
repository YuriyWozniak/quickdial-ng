// Quick Dial NG — background page: export and import of settings, tiles, pictures and themes
app.Backup = {};

app.Backup.export = async function(){
	const images = await app.Images.get(app.Images.idsInTree(app.node));
	let settings = app.settings;
	const root = await app.Bookmarks.portablePath(settings.grid.root); // A top folder by its fixed name: the backup imports in any language
	if(root != settings.grid.root) settings = Object.assign({}, settings, { grid: Object.assign({}, settings.grid, { root }) });
	const data = { format: QDCommon.BACKUP_FORMAT, version: app.Settings.DATA_VERSION, settings, node: app.Backup._clean(app.node), images };
	if(app.Themes.list.length) data.themes = app.Themes.list;
	return data;
};
app.Backup._clean = function(value){ // Deep copy without transient "__" fields
	return JSON.parse(JSON.stringify(value), (key, v) => key.startsWith('__') ? undefined : v);
};
app.Backup._mergeDefaults = function(defaults, value){ // Imported values win; anything missing (older backups) falls back to defaults
	if(value === undefined) return defaults;
	const isObject = v => v && typeof v == 'object' && !Array.isArray(v);
	if(!isObject(defaults) || !isObject(value)) return value;
	const result = {};
	for(const key in defaults) result[key] = app.Backup._mergeDefaults(defaults[key], value[key]);
	for(const key in value) if(!(key in defaults)) result[key] = value[key];
	return result;
};
app.Backup._loadRoot = async function(rootPath){ // Promise<bookmark subtree of the Quick Dial root folder> (created if missing)
	const item = await app.Bookmarks.load(rootPath);
	if(!item) throw new Error(QDCommon.text('backupNoBookmarksFolder', rootPath));
	return item.children ? item : Object.assign(item, { children: [] }); // A folder just made comes without its (empty) list
};
// Whether an entry of a backup's tile tree is a tile: a folder, or a bookmark with an address
app.Backup._isTile = function(child){
	const NodeType = QDCommon.NodeType;
	return !!child && (child.type == NodeType.folder || (child.type == NodeType.bookmark && !!child.url));
};
// Links each tile to a bookmark (by id, then URL / folder name), creating missing ones; cell positions are kept
app.Backup._attachBookmarks = async function(gridNode, folder, idMap, stats){
	const NodeType = QDCommon.NodeType;
	const claimed = new Set();
	const bookmarks = (folder.children || []).slice();
	const pick = test => {
		const bookmark = bookmarks.find(b => !claimed.has(b.id) && test(b));
		if(!bookmark) return null;
		claimed.add(bookmark.id);
		return bookmark;
	};
	const children = gridNode.children || [];
	for(const child of children){ // Pass 1: tiles whose bookmark still exists with the same id
		if(!child || !child.id) continue;
		const same = pick(b => b.id == child.id && (child.type == NodeType.folder ? b.type == 'folder' : b.url == child.url));
		if(same) child.__match = same;
	}
	// Pass 2. The bookmark for a tile: the one with its id (pass 1), else one with its address or folder name that no
	// tile has taken yet, else a new one
	const bookmarkFor = async child => {
		const isFolder = child.type == NodeType.folder;
		const match = child.__match || pick(b => isFolder ? b.type == 'folder' && b.title == child.title : b.type == 'bookmark' && b.url == child.url);
		delete child.__match;
		if(match){
			stats.matched++;
			return match;
		}
		const info = { parentId: folder.id, title: child.title || child.url || 'Folder' };
		if(!isFolder) info.url = child.url;
		const created = await browser.bookmarks.create(info);
		if(isFolder) created.children = [];
		stats.created++;
		return created;
	};
	for(let i = 0; i < children.length; i++){
		const child = children[i];
		if(!app.Backup._isTile(child)){
			children[i] = { type: NodeType.empty }; // Empty cell (or unusable entry): keeps the gap
			continue;
		}
		const oldId = child.id, match = await bookmarkFor(child);
		child.id = match.id;
		if(oldId) idMap[oldId] = match.id;
		if(child.type != NodeType.folder){
			stats.tiles++;
			continue;
		}
		stats.folders++;
		app.GridNodes.setOwnGrid(child, child.grid); // Within the limits, whatever the file holds
		if(!child.children) child.children = [];
		await app.Backup._attachBookmarks(child, match, idMap, stats);
	}
	gridNode.children = children;
	app.GridNodes._trimEmpty(gridNode);
};
// The imported settings and tiles replace the ones in use, with their pictures ({ bookmark id: data URL }). Nothing in
// use is removed until the new data is stored: first the new pictures (a tile that keeps its bookmark gets its picture
// replaced), then the settings and tiles, and only then the pictures no new tile has. When a write fails, the data in
// use stays as it was, the new pictures stored so far are removed, and the promise rejects.
app.Backup._replaceData = async function(settings, node, images){
	const before = { settings: app.settings, node: app.node, userData: app.Settings.holdsUserData() };
	const oldIds = app.Images.idsInTree(app.node);
	try {
		await app.Images.extractFromTree(node, images);
		app.settings = settings;
		app.node = node;
		app.Settings.useUserData(); // The user replaces the data: saved even after a failed load (see Settings.init)
		await app.Settings.save();
	} catch(e){
		app.settings = before.settings;
		app.node = before.node;
		if(!before.userData) app.Settings.keepStoredData();
		app.Images.clearCache(); // It may hold new pictures under ids the tiles in use have
		await app.Images.remove(app.Images.idsInTree(node).filter(id => !oldIds.includes(id))).catch(() => {});
		throw e;
	}
	const newIds = app.Images.idsInTree(node);
	await app.Images.remove(oldIds.filter(id => !newIds.includes(id))) // The import is done: a picture left behind only takes room
		.catch(e => console.error('Quick Dial NG: removing the pictures of the tiles replaced by the import failed', e));
};
app.Backup.import = async function(data){ // Accepts a quickdial-ng backup or an original Quick Dial data dump ({ version: 4, settings, node })
	if(!data || !data.settings || !data.node || !data.settings.grid) throw new Error(QDCommon.text('backupNotABackup'));
	const imported = app.Backup._clean(data.settings);
	// Older backups and the original Quick Dial's exports: before the defaults fill in, so the old toolbar switch still counts.
	// This also checks the style (Settings.limitValues): its values end up in CSS text. The defaults added after it are valid.
	app.Settings.migrate(imported);
	const settings = app.Backup._mergeDefaults(app.Settings.defaults(), imported);
	app.Settings.resolvePictures(settings, null); // Backups carry the pictures inline; a stored-picture mark without one becomes the default
	const node = app.Backup._clean(data.node);
	delete node.grid; // Only folder tiles have a grid of their own: the dial's first page has that of Settings
	const stats = { tiles: 0, folders: 0, matched: 0, created: 0, images: 0 };
	const idMap = {};
	app.Bookmarks.removeListener(); // No bookmark events while the tree is rebuilt
	try {
		const folder = await app.Backup._loadRoot(settings.grid.root);
		await app.Backup._attachBookmarks(node, folder, idMap, stats);
		node.id = folder.id;
		let images = null;
		if(data.images){ // Backup images are keyed by the old bookmark ids
			images = {};
			for(const oldId in data.images) if(idMap[oldId]) images[idMap[oldId]] = data.images[oldId];
		}
		await app.Backup._replaceData(settings, node, images);
		stats.images = app.Images.idsInTree(app.node).length;
		if(Array.isArray(data.themes) && data.themes.length){ // Themes from the backup are added; a theme with the same name is replaced
			const names = data.themes.map(t => String(t && t.name).trim().toLowerCase());
			// The settings and tiles are in use already: if storage refuses the themes (logged), the user's stay as they were
			await app.Themes.save(data.themes.concat(app.Themes.list.filter(t => !names.includes(t.name.toLowerCase())))).catch(() => {});
		}
	} finally {
		app.Bookmarks.initListener();
	}
	await app.Language.apply(); // The backup may hold another language
	app.Messages.broadcast(app.Messages.Commands.settingsChanged);
	app.ContextMenus.updateMenu();
	await app.GridNodes.sync(app.node, app.settings.grid.root);
	app.Messages.broadcast(app.Messages.Commands.gridNodesLoaded);
	return Object.assign({ ok: true }, stats);
};
