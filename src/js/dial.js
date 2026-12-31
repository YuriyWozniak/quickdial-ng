/* exported dialPage */
// The dial page (dial.html). `dialPage` is its controller: it gets the settings and the tiles from the background page (or,
// for its first drawing, from storage: dialPage.Stored), follows the background page's messages, handles the mouse and the keyboard, and runs the tile commands (new
// bookmark, delete...). js/grid.js (`dialGrid`) draws the tiles. Both are window properties: the tests, the benchmark
// probe and the screenshot maker reach them.
// eslint-disable-next-line no-var
var dialPage = {
	RETRY_DELAY: 500, // ms after the page loads: no settings yet and no answer pending means asking the background page again
	WHEEL_REST: 300, // ms the mouse wheel must rest before it turns another page: a touchpad sends many wheel events per swipe
	PROPERTIES_WIDTH: 780, // the tile Properties popup: the tile and the form side by side (it shrinks to fit its content's height)
	PROPERTIES_HEIGHT: 700 // room for the site's icons to choose from (.qd-frame never grows past the window)
};
// The folder a dial address shows: '/' or '/Work/' (?path=/Work, from a folder tile's link)
dialPage.pathOf = function(address){
	const path = new URL(address).searchParams.get('path');
	return path ? path + '/' : '/';
};
dialPage.path = dialPage.pathOf(window.location); // The folder shown (dialPage.Folders changes it)

// The page's colour until the settings come is dialbg.js's (from ?bg=); the body's own background is the settings'
document.addEventListener('DOMContentLoaded', () => {
	dialGrid.init();
	dialPage.init();
	setTimeout(() => { // Safety net for when the background page could not be reached and no broadcast arrived
		if(!dialPage.settings && !dialPage._waitingForBackground) dialPage.init();
	}, dialPage.RETRY_DELAY);
});

// ----- Input -----
window.addEventListener('resize', () => {
	if(dialPage.settings) dialGrid.updateGridLayout();
});
window.addEventListener('wheel', e => { dialPage._onWheel(e); });
window.addEventListener('keyup', e => {
	if(e.key == 'PageDown') dialPage.turnPage(1);
	else if(e.key == 'PageUp') dialPage.turnPage(-1);
});
window.addEventListener('popstate', () => { dialPage.Folders._show(); }); // The browser's Back and Forward, and Back on the dial
window.addEventListener('keydown', e => { // Enter on a tile reached with Tab opens it: the click effect shows too
	const link = e.key == 'Enter' && !e.repeat && dialPage.settings ? document.activeElement : null;
	if(link && link.tagName == 'A' && dialGrid.cellIndex(link) >= 0) dialGrid.showClick(link);
});
// The tiles: one listener each for the whole page, not one per cell (the grid is rebuilt on every settings change)
document.addEventListener('mousedown', e => { dialPage._onMouseDown(e); });
document.addEventListener('click', e => { dialPage.Folders._onClick(e); }, true); // Before what else a click does
document.addEventListener('dragstart', e => { dialPage._onDragStart(e); });
document.addEventListener('dragover', e => { dialPage._onDragOver(e); });
document.addEventListener('drop', e => { dialPage._onDrop(e); });
document.addEventListener('dragend', () => { dialPage._onDragEnd(); });

dialPage.init = function(){
	if(dialPage.drawAtOnce()) return;
	dialPage._waitingForBackground = true;
	dialPage.getSettings().then(settings => {
		dialPage._waitingForBackground = false;
		dialPage.Settings._changed(settings);
		dialPage.loadFolder();
		dialPage.listen();
	});
};

// ----- The background page -----
// The dial reads from it directly when it runs in the same process (dialPage.bg, its `app`), instead of copying the
// settings, the tiles and their pictures through messages (QDClient). Out of its reach, the first drawing comes
// from storage (dialPage.Stored below).

// Draws from the background page without waiting for anything, when it is within reach and has loaded: the tiles and
// their pictures are then in the page's first paint. False when there is something to wait for (a private window,
// which only gets messages, a browser that is still starting, or Chrome, which has no such page); dialPage.init then asks and waits.
dialPage.drawAtOnce = function(){
	const page = browser.extension.getBackgroundPage();
	if(!page || !page.app || !page.app.isReady) return false;
	dialPage.bg = page.app;
	dialPage.Settings._changed(dialPage.bg.settings);
	dialPage.Tiles._changed(dialPage.bg.Tiles.getFolder(dialPage.bg.rootFolder, dialPage.path.slice(1)));
	dialPage.listen();
	return true;
};
// The three places the dial's data comes from answer the same three questions: settings(), folderAt(path) (the folder
// shown at '/', '/Work/') and pictures(ids) ({ id: data URL }). dialPage.source() is the one in use:
//   dialPage.Direct  the background page's own objects, in the same process
//   dialPage.Stored  storage.local, for the first drawing out of the background page's reach (further down); from the
//               first change on it hands over to
//   dialPage.Asked   the background page, by messages
dialPage.Direct = {
	settings: () => Promise.resolve(dialPage.bg.ready).then(() => dialPage.bg.settings), // At browser start the background page may still be loading its settings
	folderAt: path => Promise.resolve(dialPage.bg.ready).then(() => dialPage.bg.Tiles.getFolder(dialPage.bg.rootFolder, path.slice(1))),
	pictures: ids => dialPage.bg.Images ? dialPage.bg.Images.get(ids) : dialPage.readPictures(ids)
};
dialPage.Asked = {
	settings: () => QDClient.getSettings(),
	folderAt: path => QDClient.getFolder(path),
	pictures: ids => dialPage.readPictures(ids) // Stored before their tile says it has one: no message is needed for them
};
dialPage.source = () => dialPage.bg ? dialPage.Direct : dialPage.Stored;
// Never rejects: no settings resolves with null.
dialPage.getSettings = function(){
	return browser.runtime.getBackgroundPage().catch(() => null).then(page => { // Chrome rejects: it has no such page
		dialPage.bg = (page && page.app) ? page.app : null;
		return dialPage.source().settings();
	}).catch(() => null);
};
dialPage.getFolder = path => dialPage.source().folderAt(path);
// Reads the folder shown and draws it, unless the page shows another one by then. Resolves with it, or with nothing when it is gone.
dialPage.loadFolder = function(){
	const path = dialPage.path;
	return dialPage.getFolder(path).then(folder => {
		if(path == dialPage.path) dialPage.Tiles._changed(folder);
		return folder;
	});
};
dialPage.getImages = ids => dialPage.source().pictures(ids).catch(() => ({})); // Never rejects
// The tiles' pictures from storage.local; never rejects. Chrome's dial has its copies of them (QDTileCopies in chrome/js/tilecopies.js).
dialPage.readPictures = ids => window.QDTileCopies ? QDTileCopies.read(ids) : dialPage.readFullPictures(ids);
dialPage.readFullPictures = function(ids){
	return browser.storage.local.get(ids.map(QDCommon.tilePictureKey)).then(data => {
		const pictures = {};
		for(const id of ids) if(data[QDCommon.tilePictureKey(id)]) pictures[id] = data[QDCommon.tilePictureKey(id)];
		return pictures;
	}, () => ({}));
};
dialPage.getCachedImage = function(id){ // A picture the background page holds in memory already (same process only), or null
	return (dialPage.bg && dialPage.bg.Images && dialPage.bg.Images.cached(id)) || null;
};
// Messages the background page sends to every page
dialPage.listen = function(){
	if(dialPage._listening) return; // dialPage.init can run more than once; register the listener only once
	dialPage._listening = true;
	const Commands = QDCommon.Commands;
	// The cell may show no tile any more (the folder changed while the menu was open): the item does nothing then
	const onTile = action => () => {
		const link = dialPage._selectedLink && dialPage._selectedLink.tile ? dialPage._selectedLink : null;
		if(link) action(link);
	};
	QDClient.listen({
		[Commands.settingsChanged]: () => { dialPage.Stored.forget(); dialPage.getSettings().then(dialPage.Settings._changed); },
		[Commands.tilesChanged]: () => { dialPage.Stored.forget(); dialPage.loadFolder(); },
		[Commands.menuCreateBookmark]: () => { dialPage.createBookmark(); },
		[Commands.menuCreateFolder]: () => { dialPage.createFolder(); },
		[Commands.menuEditProperties]: onTile(link => dialPage.editProperties(link)),
		[Commands.menuRefreshTile]: onTile(link => dialPage.refreshTile(link)),
		[Commands.menuCapturePage]: onTile(link => dialPage.capturePage(link)),
		[Commands.menuUseSiteIcon]: onTile(link => dialPage.useSiteIcon(link)),
		[Commands.menuDeleteTile]: onTile(link => dialPage.deleteTile(link))
	});
};

// ----- The stored data, read by the dial itself -----
// Where the background page is out of reach (Chrome, whose worker is stopped most of the time and takes about 50 ms to
// start; a private window), the first drawing reads storage.local itself: one read in place of three messages, and
// Chrome's worker is not started for it. Only the first: settings and tiles are stored a moment after they change
// (Store.SAVE_DELAY in the background page), so from the first notice of a change on, the background page is
// asked. For the same reason the background page is asked before it is told to make a picture (dialPage.Stored.recheck).
// Tile pictures are stored before their tile says it has one, and are always read here.
dialPage.Stored = {
	_data: null, // The promise of the one read: { settings, rootFolder }, or null
	_isCurrent: true, // false from the first change on
	isShown: false // The tiles on the page are those read here
};
// Resolves with { settings, rootFolder } as stored, or with null when the background page has to be asked instead: after a
// change, when nothing is stored yet (a first start), when another version of Quick Dial NG wrote the data (the
// background page brings it up to date first), or when it is not whole
dialPage.Stored.read = function(){
	if(!dialPage.Stored._isCurrent) return Promise.resolve(null);
	if(!dialPage.Stored._data) dialPage.Stored._data = dialPage.Stored._read().catch(() => null).then(stored => {
		if(!stored) dialPage.Stored.forget();
		return stored;
	});
	return dialPage.Stored._data.then(stored => dialPage.Stored._isCurrent ? stored : null);
};
dialPage.Stored._read = async function(){
	browser.storage.onChanged.addListener(dialPage.Stored._onWritten);
	const pictureKeys = Object.keys(QDCommon.PICTURE_PATHS).map(QDCommon.settingsPictureKey);
	const data = await browser.storage.local.get(['version', QDCommon.WRITTEN_BY, 'settings', 'node'].concat(pictureKeys));
	const { settings, node: rootFolder } = data;
	const isThisVersions = data.version == QDCommon.DATA_VERSION && data[QDCommon.WRITTEN_BY] == browser.runtime.getManifest().version;
	if(!isThisVersions || !settings || !settings.grid || !rootFolder || !Array.isArray(rootFolder.children)) return null;
	for(const name in QDCommon.PICTURE_PATHS){ // The settings' own pictures are stored beside them
		const path = QDCommon.PICTURE_PATHS[name], picture = data[QDCommon.settingsPictureKey(name)];
		if(QDCommon.getPath(settings, path) != QDCommon.KEPT_PICTURE) continue;
		if(typeof picture != 'string') return null; // Gone: the background page knows what is shown in its place
		QDCommon.setPath(settings, path, picture);
	}
	return { settings, rootFolder };
};
dialPage.Stored.settings = () => dialPage.Stored.read().then(stored => stored ? stored.settings : dialPage.Asked.settings());
dialPage.Stored.folderAt = function(path){
	return dialPage.Stored.read().then(stored => {
		if(!stored) return dialPage.Asked.folderAt(path);
		dialPage.Stored.isShown = true;
		return QDCommon.folderAt(stored.rootFolder, path.slice(1));
	});
};
dialPage.Stored.pictures = ids => dialPage.readPictures(ids);
dialPage.Stored.forget = function(){ // A change: what was read is no longer what the background page has
	dialPage.Stored._isCurrent = dialPage.Stored.isShown = false;
	browser.storage.onChanged.removeListener(dialPage.Stored._onWritten);
};
// A change made just before the page opened is stored only after the page has read, and its notice went out before the
// page listened: the write is the notice then (until the first notice comes)
dialPage.Stored._onWritten = function(changes, area){
	if(area != 'local' || !('settings' in changes || 'node' in changes)) return;
	dialPage.Stored.forget();
	if('settings' in changes) dialPage.getSettings().then(dialPage.Settings._changed);
	if('node' in changes) dialPage.loadFolder();
};
// The tiles on the page lack a picture the background page would be asked to make. Read from storage, they may only
// be behind it: the background page is asked for the tiles first (true), and the pictures are asked for when its answer is drawn.
dialPage.Stored.recheck = function(){
	if(!dialPage.Stored.isShown) return false;
	dialPage.Stored.forget();
	dialPage.loadFolder();
	return true;
};

dialPage.Settings = {};
dialPage.Settings._changed = function(settings){
	if(!settings || !settings.grid) return; // The background page could not be reached
	// The background page's own settings (same process) are replaced on every change, never changed in place: the same
	// object is what this page shows already (at browser start, settingsChanged comes after the first drawing)
	if(settings === dialPage.settings) return;
	dialPage.settings = settings;
	document.documentElement.style.backgroundColor = ''; // Drop dialbg.js's early colour: the body's background (colour and image) fills the page from now on
	dialGrid.initStyles();
	dialGrid.initGrid();
	// A new grid is empty: fill it with the tiles already known. The background page also sends tilesChanged
	// after a settings change, but its answer may arrive before these settings do.
	if(dialPage.folder) dialPage.draw();
};

dialPage.Tiles = {};
dialPage.Tiles._changed = function(folder){
	if(!folder || !dialPage.settings) return; // The folder is gone (deleted, or renamed in the Library), or there are no settings to draw it with
	dialPage.folder = folder;
	dialGrid.titleElement.innerText = dialPage.folder.title || QDCommon.text('extensionName'); // No title yet: the folder is still to be made
	dialGrid.fitGridToFolder();
	dialPage.draw();
};

// Draws the current page, then loads the pictures it left pending and has the missing ones made: those of tiles
// without a picture, and those marked as stored that storage doesn't have (lost)
dialPage.draw = function(){
	const drawn = dialGrid.populateGrid();
	dialPage.Welcome.update();
	for(const child of dialPage.folder.children) if(child && child.image) dialPage._asked.missing.delete(child.id); // Answered: a picture, or none
	if(drawn.missing.length && dialPage.Stored.recheck()) return;
	drawn.missing.forEach(link => { if(dialPage._askOnce('missing', link.tile)) QDClient.refreshTile(dialPage.path, link.tile.id); });
	if(drawn.pending.length) dialPage.getImages(drawn.pending.map(p => p.tile.id)).then(images => {
		dialGrid.showImages(drawn.pending, images);
		if(window.QDTileCopies) QDTileCopies.review(drawn.pending);
		const lost = drawn.pending.filter(entry => !images[entry.tile.id] && entry.link.tile == entry.tile);
		for(const entry of drawn.pending) if(images[entry.tile.id]) dialPage._asked.lost.delete(entry.tile.id);
		if(lost.length && dialPage.Stored.recheck()) return;
		for(const entry of lost) if(dialPage._askOnce('lost', entry.tile)) QDClient.remakeLostPicture(dialPage.path, entry.tile.id);
	});
};
// The pictures this page asked the background page to make, by kind ('missing', 'lost'): tile id -> its address then.
// A tile is asked for once per address while it is waiting: if the picture doesn't come (the background page should
// mark it as none), the page doesn't ask again on every redraw. Once the tile has a picture (or none), it is forgotten.
dialPage._asked = { missing: new Map(), lost: new Map() };
dialPage._askOnce = function(kind, tile){ // Whether to ask now; remembers it
	const asked = dialPage._asked[kind];
	if(asked.has(tile.id) && asked.get(tile.id) == tile.url) return false;
	asked.set(tile.id, tile.url);
	return true;
};
dialPage.turnPage = function(step){ // Mouse wheel, PageDown / PageUp
	if(!dialPage.settings || !dialPage.folder) return;
	const page = dialGrid.page + step;
	if(page < 1 || page > dialGrid.maxPage) return;
	dialGrid.page = page;
	window.history.replaceState({ ...window.history.state, page }, ''); // For when the browser goes back to this folder
	dialPage.draw();
};

// ----- Opening folders -----
// A folder opens in the page that shows its tile: the page stays, and only the tiles change, which takes a third of the
// time a new page does. Each folder has its own address and its own place in the tab's history, as a page has, so
// Back, Forward, reloading and bookmarks work as with pages. A place in the history remembers (history.state):
//   openedFrom  the folder this one was opened from in the page (null: none); missing where the page was loaded
//   page        the page of the folder that was shown, once another than the first was
dialPage.Folders = { _hasJustOpened: false }; // _hasJustOpened: the last click opened a folder
dialPage.Folders._onClick = function(e){
	const link = e.target.closest ? e.target.closest('a') : null, isTile = !!link && dialGrid.cellIndex(link) >= 0;
	const isBack = isTile && link.classList.contains('is-back'), isFolder = isTile && link.classList.contains('is-folder');
	if(isTile && !isBack && e.detail > 1 && dialPage.Folders._hasJustOpened){ // A double click on a folder: its second click is on a tile of that folder
		e.preventDefault();
		e.stopPropagation();
		return;
	}
	dialPage.Folders._hasJustOpened = false;
	if(!(isBack || isFolder) || dialPage.Folders._opensElsewhere(e, link)) return;
	e.preventDefault();
	dialPage.Folders._hasJustOpened = true;
	if(isBack) dialPage.Folders._goBack(link.href);
	else dialPage.Folders._open(link.href);
};
// Whether a click opens the link in a new tab or window: that is the browser's to do
dialPage.Folders._opensElsewhere = (e, link) => !!link.target || e.ctrlKey || e.shiftKey || e.metaKey || e.altKey;
dialPage.Folders._open = function(address){
	window.history.pushState({ openedFrom: dialPage.path }, '', address);
	dialPage.Folders._show();
};
// Back goes back in the tab's history when the tab came from the folder above, so it isn't there twice; otherwise (the
// folder was opened in a new tab, or from a link) the folder above takes this one's place.
dialPage.Folders._goBack = function(address){
	if(dialPage.Folders._cameFrom(dialPage.pathOf(address))) window.history.back(); // Answered by popstate, or by the page before this one
	else {
		window.history.replaceState({ openedFrom: null }, '', address);
		dialPage.Folders._show();
	}
};
dialPage.Folders._cameFrom = function(path){ // Whether the place before this one in the tab's history is the dial on the folder at path
	const { state } = window.history;
	if(state && state.openedFrom !== undefined) return state.openedFrom == path;
	if(window.history.length < 2 || !document.referrer) return false;
	try {
		const from = new URL(document.referrer);
		return from.origin == window.location.origin && from.pathname == window.location.pathname && dialPage.pathOf(from) == path;
	} catch(e) {
		return false;
	}
};
// Shows the folder of the page's address in place of the one shown. A folder that is gone, or a dialog open over the
// tiles (the browser's Back leaves both behind), has the page loaded again instead.
dialPage.Folders._show = function(){
	const { state } = window.history;
	if(document.querySelector('.qd-overlay')){
		window.location.reload();
		return;
	}
	dialPage.path = dialPage.pathOf(window.location);
	dialGrid.page = (state && state.page) || 1;
	dialPage._selectedLink = null;
	dialPage._asked = { missing: new Map(), lost: new Map() };
	if(document.activeElement) document.activeElement.blur(); // The tile that had the focus is another one now
	if(dialPage.settings) dialPage.loadFolder().then(folder => { if(!folder) window.location.reload(); });
};
// One page per wheel gesture: the first event turns a page, the rest are ignored until the wheel has rested for
// WHEEL_REST. A mouse notch is a gesture of its own; a touchpad swipe sends many events.
dialPage._onWheel = function(e){
	if(!e.deltaY) return;
	const resting = !dialPage._wheelTimer;
	clearTimeout(dialPage._wheelTimer);
	dialPage._wheelTimer = setTimeout(() => { dialPage._wheelTimer = null; }, dialPage.WHEEL_REST);
	if(resting) dialPage.turnPage(e.deltaY > 0 ? 1 : -1);
};

// ----- Mouse: the tile menu, and drag and drop (a tile dropped on another cell of the same folder swaps places with it;
// while a tile is dragged, grid lines set to show then show) -----
dialPage._onMouseDown = function(e){ // the tile the tile menu acts on; the click effect on a left or middle click
	const link = e.target.closest ? e.target.closest('a') : null;
	if(!link || dialGrid.cellIndex(link) < 0) return;
	dialPage._selectedLink = link;
	if((e.button == 0 || e.button == 1) && dialPage.settings) dialGrid.showClick(link, e.clientX, e.clientY);
};
// What _onDragStart set, if it came from this folder. While a tile is still over the page, Chrome keeps the event's own
// data back until the drop: this page's copy (_dragged) stands in for it.
dialPage._dragged = null;
dialPage._dragData = function(e){
	try {
		const data = JSON.parse(e.dataTransfer.getData('text') || dialPage._dragged);
		return data && dialPage.folder && data.parentId == dialPage.folder.id ? data : null;
	} catch(err){
		return null;
	}
};
dialPage._onDragStart = function(e){
	const cellIndex = dialGrid.cellIndex(e.target);
	if(cellIndex < 0) return; // not a tile
	if(!e.target.tile){ // empty cells and Back
		e.preventDefault();
		return;
	}
	dialPage._dragged = JSON.stringify({ parentId: dialPage.folder.id, id: e.target.tile.id, index: dialGrid.tileIndex(cellIndex) });
	e.dataTransfer.setData('text/plain', dialPage._dragged);
	dialGrid.showDragging(true);
};
dialPage._onDragEnd = function(){ // dropped, or the drag cancelled (Escape, released outside the page)
	dialPage._dragged = null;
	dialGrid.showDragging(false);
};
dialPage._onDragOver = function(e){
	const cellIndex = dialGrid.cellIndex(e.target);
	if(cellIndex < 0) return; // outside the grid: Firefox's own handling
	e.preventDefault();
	e.dataTransfer.dropEffect = dialPage._dragData(e) && !dialGrid.isBackCell(cellIndex) ? 'move' : 'none'; // the Back cell takes no drop
};
dialPage._onDrop = function(e){
	const cellIndex = dialGrid.cellIndex(e.target);
	if(cellIndex < 0) return;
	e.preventDefault();
	if(e.buttons == 1) return;
	const data = dialPage._dragData(e);
	if(!data || dialGrid.isBackCell(cellIndex)) return;
	const newIndex = dialGrid.tileIndex(cellIndex);
	if(data.index != newIndex) QDClient.moveTile(dialPage.path, data.id, newIndex); // By id: the folder may have changed since the drag began
};

// ----- The welcome in place of an empty dial (js/welcome.js, loaded only then) -----
// It goes with the first tile. Its close button clears the page for the right-click menu, on this page only: the next
// empty dial has it again.
dialPage.Welcome = { _panel: null, _isWanted: false, _isClosed: false, _files: null };
dialPage.Welcome.update = function(){ // After every drawing
	const Welcome = dialPage.Welcome, { path, folder } = dialPage;
	// The dial's own folder, once it is there (it has an id), with nothing in it. An empty folder on the dial stays empty.
	Welcome._isWanted = !Welcome._isClosed && path == '/' && !!folder.id && !folder.children.some(child => child && child.id);
	if(!Welcome._isWanted && Welcome._panel){
		Welcome._panel.remove();
		Welcome._panel = null;
	}
	if(Welcome._isWanted && !Welcome._panel) Welcome._load().then(() => {
		if(!Welcome._isWanted || Welcome._panel) return; // A tile came meanwhile, or another drawing was faster
		Welcome._panel = window.QDWelcome.create(dialPage.settings, { createBookmark: dialPage.createBookmark, close: Welcome._close });
		document.body.append(Welcome._panel);
	});
};
dialPage.Welcome._load = function(){ // The dialogs' files first: it uses their styles and helpers
	const Welcome = dialPage.Welcome;
	if(!Welcome._files) Welcome._files = dialPage.loadUI().then(() => dialPage._loadFiles('/css/welcome.css', '/js/welcome.js'));
	return Welcome._files;
};
dialPage.Welcome._close = function(){
	dialPage.Welcome._isClosed = true;
	dialPage.Welcome.update();
};

// ----- Commands (the tile menu and the dial's menu) -----
// The dialog and popup helpers (css/ui.css, js/ui.js) are loaded only when first needed, so they never slow down drawing the dial.
dialPage.loadUI = function(){
	if(!dialPage._ui) dialPage._ui = dialPage._loadFiles('/css/ui.css', '/js/ui.js').then(() => {
		dialGrid.applyAccent();
		return window.QDUI;
	});
	return dialPage._ui;
};
dialPage._loadFiles = function(stylesheet, scriptFile){ // Resolves when both are in the page (or could not be read)
	return new Promise(resolve => {
		let pending = 2;
		const done = () => { if(--pending == 0) resolve(); };
		const css = document.createElement('link');
		css.rel = 'stylesheet'; css.href = stylesheet;
		css.onload = css.onerror = done;
		const script = document.createElement('script');
		script.src = scriptFile;
		script.onload = script.onerror = done;
		document.head.appendChild(css);
		document.head.appendChild(script);
	});
};
dialPage.createBookmark = function(){
	dialPage.loadUI().then(ui => {
		return ui.dialog({
			title: QDCommon.text('dialogNewBookmarkTitle'),
			message: QDCommon.text('dialogNewBookmarkPrompt'),
			value: 'https://', placeholder: 'https://example.com', okText: QDCommon.text('dialogNewBookmarkAdd'),
			validate: address => QDCommon.toAddress(address) ? '' : QDCommon.text('dialogInvalidAddress'),
			transform: QDCommon.toAddress // "example.com" is a web address
		});
	}).then(url => { if(url) QDClient.createBookmark(dialPage.path, url, url); });
};
dialPage.createFolder = function(){
	dialPage.loadUI().then(ui => {
		return ui.dialog({ title: QDCommon.text('dialogNewFolderTitle'), message: QDCommon.text('dialogNewFolderPrompt'),
			value: QDCommon.text('dialogNewFolderDefaultName'), okText: QDCommon.text('dialogNewFolderCreate') });
	}).then(name => { if(name) QDClient.createFolder(dialPage.path, name); });
};
dialPage.deleteTile = function(link){ // Delete: asks first
	const tile = link.tile;
	dialPage.loadUI().then(ui => {
		return ui.dialog({ title: QDCommon.text('dialogDeleteConfirmation', tile.title), message: tile.url || '', okText: QDCommon.text('menuDeleteItem'), danger: true });
	}).then(ok => { if(ok) QDClient.deleteTile(dialPage.path, tile.id); });
};
dialPage.refreshTile = function(link){ // Refresh: download the page for its title and picture
	dialGrid.showLoading(link);
	QDClient.refreshTile(dialPage.path, link.tile.id);
};
dialPage.capturePage = function(link){ // Capture page: open it in a tab and take a picture
	dialGrid.showLoading(link);
	QDClient.capturePage(dialPage.path, link.tile.id);
};
dialPage.useSiteIcon = function(link){ // Use site icon: the site's own icon as the picture, from now on
	dialGrid.showLoading(link);
	QDClient.useSiteIcon(dialPage.path, link.tile.id);
};
dialPage.editProperties = function(link){
	dialPage.loadUI().then(ui => { ui.openPopup('/html/properties.html?id=' + link.tile.id, dialPage.PROPERTIES_WIDTH, dialPage.PROPERTIES_HEIGHT); });
};
