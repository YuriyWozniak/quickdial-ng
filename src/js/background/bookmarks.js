// Quick Dial NG — background page: the Quick Dial bookmarks folder and its events.
// Changes made outside the Quick Dial tree are ignored; changes inside it re-sync the tiles.
app.Bookmarks = {};

app.Bookmarks._isTracked = function(...ids){ // True if any of the given bookmark ids belongs to the Quick Dial tree (or the tree is not loaded yet)
	if(!app.node || !app.node.id) return true;
	return ids.some(id => id && app.GridNodes.getNodeById(id));
};
// Bookmark events often come in a burst (a folder of bookmarks moved in, an import in the Library): GridNodes.sync runs
// once more for all that came while it ran, and the pages are told once, after the last of them
app.Bookmarks._resyncsAsked = 0;
app.Bookmarks._resync = function(){
	const asked = ++app.Bookmarks._resyncsAsked;
	app.GridNodes.sync(app.node, app.settings.grid.root).then(() => {
		if(asked == app.Bookmarks._resyncsAsked) app.Messages.broadcast(app.Messages.Commands.gridNodesLoaded);
	});
};
// Changes of our own under way (quietly), by event: while one is, events of that kind are not ours to react to
app.Bookmarks._quiet = { onCreated: 0, onChanged: 0, onMoved: 0, onRemoved: 0 };
app.Bookmarks._onCreated = function(id, bookmark){
	const parentId = bookmark && bookmark.parentId;
	app.Bookmarks._checkRoot(null, parentId);
	if(!app.Bookmarks._quiet.onCreated && app.Bookmarks._isTracked(parentId)) app.Bookmarks._resync();
};
app.Bookmarks._onChanged = function(id){
	app.Bookmarks._checkRoot(id, id);
	if(!app.Bookmarks._quiet.onChanged && app.Bookmarks._isTracked(id)) app.Bookmarks._resync();
};
app.Bookmarks._onMoved = function(id, moveInfo){
	const parentId = moveInfo && moveInfo.parentId, oldParentId = moveInfo && moveInfo.oldParentId;
	app.Bookmarks._checkRoot(id, parentId, oldParentId);
	if(!app.Bookmarks._quiet.onMoved && app.Bookmarks._isTracked(id, parentId, oldParentId)) app.Bookmarks._resync();
};
app.Bookmarks._onRemoved = function(id, removeInfo){
	const parentId = removeInfo && removeInfo.parentId;
	app.Bookmarks._checkRoot(id, parentId);
	if(!app.Bookmarks._quiet.onRemoved && app.Bookmarks._isTracked(id, parentId)) app.Bookmarks._resync();
};
app.Bookmarks._listeners = { // browser.bookmarks event -> listener
	onCreated: app.Bookmarks._onCreated,
	onChanged: app.Bookmarks._onChanged,
	onMoved: app.Bookmarks._onMoved,
	onRemoved: app.Bookmarks._onRemoved
};

app.Bookmarks.initListener = function(){ // (Called from app.init) Listen to bookmark events
	app.Bookmarks._forgetRoot(); // What changed while nobody listened is not known
	for(const [event, listener] of Object.entries(app.Bookmarks._listeners)) browser.bookmarks[event].addListener(listener);
};
app.Bookmarks.removeListener = function(){ // Stop listening, e.g. while an import rebuilds the tree
	for(const [event, listener] of Object.entries(app.Bookmarks._listeners)) browser.bookmarks[event].removeListener(listener);
	app.Bookmarks._forgetRoot();
};
// Runs a bookmark change of our own without reacting to its event, e.g. quietly('onChanged', () => browser.bookmarks.update(...)).
// Events of that kind are heard again once the change is done, or has failed, and so is every change of our own that
// overlaps it (Apply to tiles updates a few bookmarks at a time): a count, not the listener taken away, which the first
// change to end would put back while the others still run (and during an import, which stops listening). Returns the
// change's promise.
app.Bookmarks.quietly = function(event, change){
	const quiet = app.Bookmarks._quiet;
	quiet[event]++;
	const done = () => { quiet[event]--; app.Bookmarks.changesDone++; };
	let result;
	try { result = change(); } catch(e){ done(); throw e; }
	return result.then(value => { done(); return value; }, e => { done(); throw e; });
};
// For a sync, which reads the folder while changes of our own may come and go (GridNodes._runSync): how many have ended,
// and whether one is under way
app.Bookmarks.changesDone = 0;
app.Bookmarks.isChanging = () => Object.values(app.Bookmarks._quiet).some(count => count > 0);
// Rename or re-address a bookmark. Resolves with whether Firefox took the change (it refuses an address it can't
// keep, or a bookmark gone meanwhile); never rejects.
app.Bookmarks.update = function(id, changes){
	return app.Bookmarks.quietly('onChanged', () => browser.bookmarks.update(id, changes)).then(() => true, () => false);
};

// Firefox gives its top folders titles in its own language ("Bookmarks Toolbar", "Lesezeichen-Symbolleiste"). A path that
// starts with "/" names them by these fixed names, so it holds in every language (a backup too); the title Firefox
// shows works as well. { name: bookmark id }
app.Bookmarks.TOP_FOLDERS = { menu: 'menu________', toolbar: 'toolbar_____', other: 'unfiled_____', mobile: 'mobile______' };
app.Bookmarks.ROOT_ID = 'root________';
// The id of the top folder a path names, or null. rest: the path below it (for a browser with more than one top folder of a kind)
app.Bookmarks._topFolderId = async function(name, rest){
	const fixed = name.toLowerCase();
	if(Object.hasOwn(app.Bookmarks.TOP_FOLDERS, fixed)) return app.Bookmarks.TOP_FOLDERS[fixed];
	const top = (await browser.bookmarks.getChildren(app.Bookmarks.ROOT_ID)).find(folder => folder.title == name);
	return top ? top.id : null;
};
/** The same path with its top folder under its fixed name ("/Bookmarks Toolbar/Dial" gives "/toolbar/Dial"), as a backup
 * keeps it; any other path as it is. Never rejects.
 * @param {string} rootPath @returns {Promise<string>} */
app.Bookmarks.portablePath = async function(rootPath){
	if(typeof rootPath != 'string' || !rootPath.startsWith('/')) return rootPath;
	const name = rootPath.slice(1).split('/')[0];
	try {
		const id = await app.Bookmarks._topFolderId(name);
		const fixed = Object.keys(app.Bookmarks.TOP_FOLDERS).find(key => app.Bookmarks.TOP_FOLDERS[key] == id);
		return fixed ? '/' + fixed + rootPath.slice(name.length + 1) : rootPath;
	} catch(e){
		return rootPath;
	}
};
/** The root folder of the dial (a path like "Quick Dial", in the Bookmarks Menu, or "/toolbar/Dial"), with the folders
 * missing on the way created. Resolves with its bookmark item (with its children, unless just created), or with null
 * when the bookmarks can't be read or written, or the path names no top folder; never rejects.
 * The folder found is remembered (_root): the next time only that folder is read, not every bookmark on the way to it
 * (the Bookmarks Menu holds all the user's), until a bookmark event says the way may have changed (_checkRoot).
 * @param {string} rootPath @returns {Promise<browser.bookmarks.BookmarkTreeNode|null>} */
app.Bookmarks.load = async function(rootPath){
	if(typeof rootPath != 'string') return null; // From a stored setting or a backup: not a path at all
	const known = app.Bookmarks._root;
	if(known && known.path === rootPath){
		const item = await browser.bookmarks.getSubTree(known.id).then(found => found[0], () => null);
		if(item && item.type == 'folder') return item;
		app.Bookmarks._forgetRoot(); // Gone (removed meanwhile, unheard): looked for by its path again
	}
	const changes = app.Bookmarks._rootChanges;
	const item = await app.Bookmarks._find(rootPath);
	// A change on the way while it was looked for may have come after the folder was read: not remembered then
	if(item && changes == app.Bookmarks._rootChanges) app.Bookmarks._root = { path: rootPath, id: item.id };
	return item;
};
// The folder `rootPath` names, walked to one level at a time, with the folders missing on the way created (see load)
app.Bookmarks._find = async function(rootPath){
	const absolute = rootPath.startsWith('/');
	let path = absolute ? rootPath.slice(1) : rootPath;
	try {
		let id = absolute ? app.Bookmarks.ROOT_ID : await app.Bookmarks._topFolderId('menu', path);
		if(absolute && path.length){ // Nothing can be made beside the top folders: the first name must be one of them
			const name = path.split('/')[0];
			path = path.slice(name.length + 1);
			id = await app.Bookmarks._topFolderId(name, path);
			if(!id) return null;
		}
		let created = null; // The last folder made on the way: the folders under it are new too
		while(path.length){
			const children = created ? [] : await browser.bookmarks.getChildren(id);
			// A folder's name may hold "/"; a bookmark of the same name is not the folder
			let folder = children.find(child => child.type == 'folder' && (path + '/').startsWith(child.title + '/'));
			if(!folder) folder = created = await browser.bookmarks.create({ parentId: id, title: path.slice(0, (path + '/').indexOf('/')) });
			id = folder.id;
			path = path.slice(folder.title.length + 1);
		}
		return created || (await browser.bookmarks.getSubTree(id))[0]; // A folder just made has no children list
	} catch(e){
		return null;
	}
};
// The dial's root folder as load last found it: { path, id }, or null
app.Bookmarks._root = null;
app.Bookmarks._rootChanges = 0; // Counts the changes that may have moved it (see _checkRoot)
app.Bookmarks._forgetRoot = function(){
	app.Bookmarks._root = null;
	app.Bookmarks._rootChanges++;
};
// A bookmark event: the item changedId (null for one created) changed, moved or was removed, in or between the folders
// parentIds. A change inside the dial's folder can't touch the way to it; any other may have (the folder itself renamed,
// moved or removed, another folder of the same name made before it), and the path may name another folder now.
app.Bookmarks._checkRoot = function(changedId, ...parentIds){
	const rootId = app.node && app.node.id;
	const inside = id => id != null && !!app.GridNodes.getNodeById(id);
	if(!rootId || changedId == rootId || !parentIds.every(inside)) app.Bookmarks._forgetRoot();
};
