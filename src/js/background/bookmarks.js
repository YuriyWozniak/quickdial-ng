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
	if(!app.Bookmarks._quiet.onCreated && app.Bookmarks._isTracked(bookmark && bookmark.parentId)) app.Bookmarks._resync();
};
app.Bookmarks._onChanged = function(id){ if(!app.Bookmarks._quiet.onChanged && app.Bookmarks._isTracked(id)) app.Bookmarks._resync(); };
app.Bookmarks._onMoved = function(id, moveInfo){
	if(!app.Bookmarks._quiet.onMoved && app.Bookmarks._isTracked(id, moveInfo && moveInfo.parentId, moveInfo && moveInfo.oldParentId)) app.Bookmarks._resync();
};
app.Bookmarks._onRemoved = function(id, removeInfo){
	if(!app.Bookmarks._quiet.onRemoved && app.Bookmarks._isTracked(id, removeInfo && removeInfo.parentId)) app.Bookmarks._resync();
};
app.Bookmarks._listeners = { // browser.bookmarks event -> listener
	onCreated: app.Bookmarks._onCreated,
	onChanged: app.Bookmarks._onChanged,
	onMoved: app.Bookmarks._onMoved,
	onRemoved: app.Bookmarks._onRemoved
};

app.Bookmarks.initListener = function(){ // (Called from app.init) Listen to bookmark events
	for(const [event, listener] of Object.entries(app.Bookmarks._listeners)) browser.bookmarks[event].addListener(listener);
};
app.Bookmarks.removeListener = function(){ // Stop listening, e.g. while an import rebuilds the tree
	for(const [event, listener] of Object.entries(app.Bookmarks._listeners)) browser.bookmarks[event].removeListener(listener);
};
// Runs a bookmark change of our own without reacting to its event, e.g. quietly('onChanged', () => browser.bookmarks.update(...)).
// Events of that kind are heard again once the change is done, or has failed, and so is every change of our own that
// overlaps it (Apply to tiles updates a few bookmarks at a time): a count, not the listener taken away, which the first
// change to end would put back while the others still run (and during an import, which stops listening). Returns the
// change's promise.
app.Bookmarks.quietly = function(event, change){
	const quiet = app.Bookmarks._quiet;
	quiet[event]++;
	const done = () => { quiet[event]--; };
	let result;
	try { result = change(); } catch(e){ done(); throw e; }
	return result.then(value => { done(); return value; }, e => { done(); throw e; });
};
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
app.Bookmarks._topFolderId = async function(name){ // The id of the top folder a path names, or null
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
 * @param {string} rootPath @returns {Promise<browser.bookmarks.BookmarkTreeNode|null>} */
app.Bookmarks.load = async function(rootPath){
	if(typeof rootPath != 'string') return null; // From a stored setting or a backup: not a path at all
	const absolute = rootPath.startsWith('/');
	let path = absolute ? rootPath.slice(1) : rootPath;
	try {
		let start = absolute ? app.Bookmarks.ROOT_ID : app.Bookmarks.TOP_FOLDERS.menu;
		if(absolute && path.length){ // Nothing can be made beside the top folders: the first name must be one of them
			const name = path.split('/')[0];
			start = await app.Bookmarks._topFolderId(name);
			if(!start) return null;
			path = path.slice(name.length + 1);
		}
		let item = (await browser.bookmarks.getSubTree(start))[0];
		while(path.length){
			// A folder just created has no children list; a bookmark of the same name is not the folder
			const child = (item.children || []).find(child => child.type == 'folder' && (path + '/').startsWith(child.title + '/'));
			item = child || await browser.bookmarks.create({ parentId: item.id, title: path.slice(0, (path + '/').indexOf('/')) });
			path = path.slice(item.title.length + 1);
		}
		return item;
	} catch(e){
		return null;
	}
};
