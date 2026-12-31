// Quick Dial NG — background page: messages from the dial, Settings and Properties pages.
// app.Messages.handlers has one handler per command (QDCommon.Commands): it gets the request and answers with a value
// or a promise of one, which the page's QDClient call resolves with. A new command is a new entry here, and a method
// of QDClient (js/common.js).
app.Messages = {};
app.Messages.Commands = QDCommon.Commands;

app.Messages.broadcast = function(cmd){ // Notify open Quick Dial pages; having none open is normal
	browser.runtime.sendMessage({ cmd }).catch(() => {});
};

// The folder of the dial at a path the pages send ("/", "/Work/"), or null when it is gone (renamed or deleted meanwhile)
app.Messages.folderAt = function(path){
	return typeof path == 'string' ? app.Tiles.getFolder(app.rootFolder, path.slice(1)) : null;
};
// The tile request.id in the folder request.path, or null when it is gone
app.Messages.tileAt = function(request){
	const folder = app.Messages.folderAt(request.path);
	return folder ? app.Tiles.getChildTile(folder, request.id) : null;
};
// Handlers that act on a folder of the dial (request.path) or on a tile (request.path, request.id): `action` runs only
// while it is still there, and its answer is the handler's; a folder or tile that is gone answers null
app.Messages._inFolder = action => request => {
	const folder = app.Messages.folderAt(request.path);
	return folder ? action(folder, request) : null;
};
app.Messages._onTile = action => request => {
	const tile = app.Messages.tileAt(request);
	return tile ? action(tile, request) : null;
};
// A change that takes a while (a new bookmark, a tile's picture): the pages show the tiles again once it is done. Answers true.
app.Messages._thenTilesChanged = promise => Promise.resolve(promise).then(() => { app.tilesChanged(); return true; });

// New settings from the Settings page, with a mark for each picture it left as it is (Settings.useKeptPictures).
// Answers true once they are stored, and rejects when they could not be (they are in use all the same); the pages,
// the menus and (for another root folder) the tiles follow.
app.Messages._setSettings = function(settings){
	app.Settings.useKeptPictures(settings);
	const rootChanged = app.settings.grid.root != settings.grid.root;
	const stored = app.Settings.update(settings);
	if(rootChanged){ // Another bookmarks folder: its tiles replace those shown, and their pictures
		app.Images.removeTree(app.rootFolder);
		app.use(app.settings, { children: [] });
	}
	app.settingsReplaced(rootChanged);
	return stored.then(() => true);
};
// Changes from Properties. Answers false when the tile is gone (deleted while its Properties window was open).
app.Messages._updateTile = function(request){
	const tile = app.Tiles.getTileById(request.id);
	if(!tile) return false;
	// Again once a new address is taken (the tile loading), and once it has its title and picture
	app.Messages._thenTilesChanged(app.Tiles.updateTile(tile, request.value, app.tilesChanged));
	app.tilesChanged();
	return true;
};

app.Messages.handlers = (function(){
	const Commands = app.Messages.Commands, Messages = app.Messages, inFolder = Messages._inFolder, onTile = Messages._onTile;
	const thenTilesChanged = Messages._thenTilesChanged;
	return Object.freeze({
		// Settings, themes, backups
		[Commands.getSettings]: () => app.settings,
		[Commands.setSettings]: request => Messages._setSettings(request.settings),
		[Commands.getThemes]: () => app.Themes.list,
		[Commands.setThemes]: request => app.Themes.save(request.themes),
		[Commands.exportData]: () => app.Backup.export(),
		[Commands.importData]: request => app.Backup.import(request.data),
		// Tiles
		[Commands.getFolder]: request => Messages.folderAt(request.path),
		[Commands.getTileById]: request => app.Tiles.getTileById(request.id),
		[Commands.getTileFolders]: request => { // The folders between the dial's own folder and the tile (Properties shows them)
			const tiles = app.Tiles.getTileWithParents(request.id);
			return tiles ? tiles.slice(1, -1).map(folder => folder.title) : [];
		},
		[Commands.getImages]: request => app.Images.get(request.ids),
		[Commands.updateTile]: request => Messages._updateTile(request),
		[Commands.moveTile]: inFolder((folder, request) => { // Answers false when the tile or the cell is not there
			const moved = app.Tiles.moveTile(folder, request.id, request.newIndex);
			if(moved) app.tilesChanged();
			return moved;
		}),
		[Commands.createBookmark]: inFolder((folder, request) => thenTilesChanged(app.Tiles.createBookmark(folder, request.url, request.title))),
		[Commands.createFolder]: inFolder((folder, request) => thenTilesChanged(app.Tiles.createFolder(folder, request.name))),
		[Commands.deleteTile]: inFolder((folder, request) => { // Answers false when the tile is not in the folder
			const deleted = app.Tiles.deleteTile(folder, request.id);
			if(deleted) app.tilesChanged();
			return deleted;
		}),
		// Tile pictures
		[Commands.refreshTile]: onTile(tile => thenTilesChanged(app.TilePictures.refresh(tile))),
		[Commands.remakeLostPicture]: onTile(tile => thenTilesChanged(app.TilePictures.remakeLost(tile))),
		[Commands.makeTileCopies]: request => app.Platform.makeTileCopies(request.boxes),
		[Commands.capturePage]: onTile(tile => thenTilesChanged(app.TilePictures.capturePage(tile))),
		[Commands.useSiteIcon]: onTile(tile => thenTilesChanged(app.TilePictures.useSiteIcon(tile))),
		// Settings: the dial pages show each tile's new picture as soon as it is made. Answers the number of tiles.
		[Commands.applyTilePicture]: request => app.TilePictures.applyToTiles(Number(request.kind), app.tilesChanged),
		// Properties: the site's icons to choose from, and a letter tile
		[Commands.findSiteIcons]: async request => Object.assign(await app.Platform.findSiteIcons(request.url), { letter: await app.Platform.letterPicture(request.url, request.title) }),
		// Properties: the icon picker's sets, and one of their icons as a tile picture
		[Commands.drawIcon]: request => app.Platform.drawIcon(request.icon),
		[Commands.iconSets]: () => app.IconSets.list(),
		[Commands.iconSet]: request => app.IconSets.get(request.name),
		// Answers { error: null } when the set is kept, else { error: why not, gone: the file isn't there any more }
		[Commands.downloadIconSet]: request => app.IconSets.download(request.name).then(() => ({ error: null }), e => ({ error: String(e && e.message || e), gone: !!(e && e.gone) })),
		[Commands.removeIconSet]: request => app.IconSets.remove(request.name).then(() => true)
	});
})();

app.Messages.init = function(){
	browser.runtime.onMessage.addListener(request => {
		const handlers = app.Messages.handlers;
		if(!request || !Object.hasOwn(handlers, request.cmd)) return undefined; // Not a command of ours
		return Promise.resolve().then(() => handlers[request.cmd](request)); // A handler that throws: the page's promise rejects
	});
};
