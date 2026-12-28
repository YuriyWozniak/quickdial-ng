// Quick Dial NG — background page: how a tile gets its title and picture from its site. Refresh downloads the page
// (or, for a tile with an icon or the user's own picture, makes that kind of picture again), Capture page opens it in a
// tab, Use site icon takes the site's own icon; new tiles get the kind chosen in Settings › Tiles › New tiles get, and
// Apply to tiles gives that kind to the tiles there are. The tree itself (finding, editing, saving): tiles.js.
app.TilePictures = {};

// Refresh, Capture page and Use site icon resolve with the site infos, or null when it failed; a folder gets its
// picture cleared or captured, and resolves with its title. One at a time per tile: asked again while one is under
// way, they answer with that one.
app.TilePictures._loading = new WeakMap(); // tile -> promise of its Refresh or Capture page under way
app.TilePictures._loadOnce = function(tile, load){
	const running = app.TilePictures._loading.get(tile);
	if(running) return running;
	tile.__isLoading = true; // Not saved ("__"); tells the tile is loading to whoever reads it meanwhile
	const finish = infos => {
		delete tile.__isLoading;
		app.TilePictures._loading.delete(tile);
		// Deleted meanwhile (or its folder, or the whole tree by an import or another root): the picture just made
		// would stay in storage with nothing pointing at it
		if(tile.id && !app.Tiles.getTileById(tile.id)) app.Images.removeTree(tile);
		return infos;
	};
	const promise = Promise.resolve().then(load).then(finish, e => {
		console.error('Quick Dial NG: loading the tile failed', e);
		return finish(null);
	});
	app.TilePictures._loading.set(tile, promise);
	return promise;
};
// The tile after its title or picture changed, and its bookmark when the title did (oldTitle: the title before).
// The address is the bookmark's already: none of these change it.
app.TilePictures._saved = function(tile, oldTitle){
	app.Tiles.save();
	if(tile.title !== oldTitle) app.Bookmarks.update(tile.id, { title: tile.title });
};
// Whether the tile keeps its picture ("Keep this picture"): Refresh, Capture page, Use site icon and Apply to tiles
// leave it as it is. A lock with no picture to keep is no lock: the tile gets one (else the dial, which asks for the
// picture of every tile without one, would ask again and again). The title has its own lock (titleLocked).
app.TilePictures._keepsPicture = tile => tile.imageLocked == true && QDCommon.hasPicture(tile);
// A screenshot from Refresh or Capture page, or null when it failed. The tree is saved once the picture is stored (or refused).
app.TilePictures._applySiteInfos = async function(tile, infos){
	const oldTitle = tile.title;
	if(infos && tile.titleLocked != true) tile.title = infos.title;
	if(!app.TilePictures._keepsPicture(tile)){
		if(infos){
			if(await app.Images.setTileImage(tile, infos.picture)) delete tile.imageSource; // A screenshot of the page now
		} else if(tile.imageSource == null || !QDCommon.hasPicture(tile)){ // A failed capture leaves an icon or the user's own picture as it was
			await app.Images.setTileImage(tile, QDCommon.PictureMark.none);
		}
	}
	app.TilePictures._saved(tile, oldTitle);
	return infos;
};
/** Refresh. @param {Tile} tile @returns {Promise<object|null>} */
app.TilePictures.refresh = function(tile){
	const TileType = QDCommon.TileType, TilePictures = app.TilePictures;
	return TilePictures._loadOnce(tile, () => {
		switch(tile.type){
			case TileType.folder: // The dial shows the folder icon again
				delete tile.imageSource;
				return app.Images.setTileImage(tile, null).then(() => {
					app.Tiles.save();
					return { title: tile.title };
				});
			case TileType.bookmark:
				if(TilePictures._hasOwnPicture(tile)) return TilePictures._refreshFromSite(tile, false);
				// A new tile, or one whose picture went with its old address (or is gone from storage)
				if(!tile.image) return TilePictures._make(tile, TilePictures.newTileKind());
				return TilePictures._screenshot(tile); // A kept picture too: the title may change
		}
		return null;
	});
};
/** The dial found no stored picture for a tile marked as having one (lost from storage): the mark is cleared, then the
 * tile gets a picture as Refresh makes one for a new tile. Nothing happens when the picture is there after all.
 * @param {Tile} tile @returns {Promise<object|null>} */
app.TilePictures.remakeLost = async function(tile){
	if(tile.type != QDCommon.TileType.bookmark || !QDCommon.hasPicture(tile)) return null;
	if(app.TilePictures._loading.has(tile)) return app.TilePictures._loading.get(tile); // A new picture is under way
	const stored = await app.Images.get([tile.id]);
	if(stored[tile.id] || !QDCommon.hasPicture(tile)) return null;
	const ImageSource = QDCommon.ImageSource;
	delete tile.image; // Only the mark: there is nothing to remove from storage
	// The user's own picture is gone: the tile gets the picture new tiles get. An icon or a letter tile is made again.
	if(tile.imageSource == ImageSource.file || tile.imageSource == ImageSource.icon) delete tile.imageSource;
	return app.TilePictures.refresh(tile);
};
// Title and picture from the page downloaded in a frame. A browser that can't draw one (app.Platform.DRAWS_PAGES) leaves
// a picture the tile has as it is (a screenshot only comes from Capture page there), and gives a tile without one the
// site's icon.
app.TilePictures._screenshot = function(tile){
	if(app.Platform.DRAWS_PAGES) return app.SiteInfos.fromFrame(tile.url).then(infos => app.TilePictures._applySiteInfos(tile, infos));
	const hasPicture = QDCommon.hasPicture(tile);
	if(!hasPicture) tile.imageSource = QDCommon.ImageSource.siteIcon;
	return app.TilePictures._refreshFromSite(tile, !hasPicture);
};
/** The picture new tiles get (Settings › Tiles › New tiles get): one of QDCommon.TilePicture. The site's icon, whatever
 * the settings say, where a page can't be drawn. @returns {number} */
app.TilePictures.newTileKind = function(){
	if(!app.Platform.DRAWS_PAGES) return QDCommon.TilePicture.siteIcon;
	const kind = app.settings && app.settings.grid && app.settings.grid.newTilePicture;
	return QDCommon.isTilePicture(kind) ? kind : QDCommon.TilePicture.page;
};
// A bookmark tile's picture of the kind `kind` (QDCommon.TilePicture), with the title from the site: a screenshot, the
// site's icon (a letter tile when it has none), or the icon with a screenshot when it has none. A tile that shows a
// screenshot already keeps it then (resolves with null). Not for a kept picture (_keepsPicture): the caller checks.
app.TilePictures._make = async function(tile, kind){
	const TilePicture = QDCommon.TilePicture, ImageSource = QDCommon.ImageSource;
	if(kind == TilePicture.siteIcon || kind == TilePicture.siteIconOrPage){
		const found = await app.Platform.findSiteIcons(tile.url, true);
		if(found.icons.length || kind == TilePicture.siteIcon){
			tile.imageSource = ImageSource.siteIcon;
			return app.TilePictures._refreshFromSite(tile, true, found);
		}
		if(tile.imageSource == null && QDCommon.hasPicture(tile)) return null;
	}
	delete tile.imageSource;
	return app.TilePictures._screenshot(tile);
};
// Whether "Apply to tiles" gives a tile a new picture of the kind `kind`: not a folder, a kept picture (_keepsPicture) or the
// user's own picture, nor a tile that has that kind already (a screenshot, or an icon or a letter tile for the icon kinds).
app.TilePictures._takes = function(tile, kind){
	const ImageSource = QDCommon.ImageSource, source = tile.imageSource;
	if(tile.type != QDCommon.TileType.bookmark || app.TilePictures._keepsPicture(tile)) return false;
	if(app.TilePictures._hasUserPicture(tile)) return false;
	const isIcon = source == ImageSource.siteIcon || source == ImageSource.letter;
	if(kind == QDCommon.TilePicture.page) return isIcon || !QDCommon.hasPicture(tile);
	return !isIcon;
};
app.TilePictures.APPLY_AT_ONCE = 4; // Apply to tiles: this many tiles get their pictures at the same time (each downloads its site)
// Apply to tiles tells of new pictures at most once in this many ms: each open dial page reads its folder and draws it again
app.TilePictures.APPLY_REPORT_MS = 300;
/** Settings › Tiles › Apply to tiles: every tile in every folder that takes a picture of the kind `kind` (see _takes)
 * gets one, APPLY_AT_ONCE tiles at a time. onTiles() is called when tiles got theirs: at once for the first, then at
 * most once every APPLY_REPORT_MS for those done meanwhile, and for the last ones before the promise resolves.
 * Resolves with the number of those tiles.
 * @param {number} kind one of QDCommon.TilePicture @param {() => void} [onTiles] @returns {Promise<number>} */
app.TilePictures.applyToTiles = async function(kind, onTiles){
	const TilePictures = app.TilePictures;
	if(!QDCommon.isTilePicture(kind)) return 0;
	let reportedAt = -Infinity, timer = null;
	const report = () => {
		clearTimeout(timer);
		timer = null;
		reportedAt = Date.now();
		onTiles();
	};
	const tileDone = () => {
		if(!onTiles || timer) return; // Told with the report already waiting
		const wait = reportedAt + TilePictures.APPLY_REPORT_MS - Date.now();
		if(wait <= 0) report();
		else timer = setTimeout(report, wait);
	};
	const tiles = [];
	const collect = folder => {
		for(const child of folder.children || []){
			if(TilePictures._takes(child, kind)) tiles.push(child);
			collect(child);
		}
	};
	collect(app.rootFolder);
	await QDCommon.forEachAtOnce(tiles, TilePictures.APPLY_AT_ONCE, async tile => {
		await TilePictures._loadOnce(tile, () => TilePictures._takes(tile, kind) ? TilePictures._make(tile, kind) : null); // It may have changed meanwhile
		tileDone();
	});
	if(timer) report();
	return tiles.length;
};
/** "Use site icon": the tile's picture becomes the site's icon (a letter tile when the site has none), and Refresh
 * keeps it one. A kept picture (_keepsPicture) is left alone; its title still comes from the site unless it is locked.
 * @param {Tile} tile @returns {Promise<object|null>} */
app.TilePictures.useSiteIcon = function(tile){
	return app.TilePictures._loadOnce(tile, () => {
		if(tile.type != QDCommon.TileType.bookmark) return null;
		if(!app.TilePictures._keepsPicture(tile)) tile.imageSource = QDCommon.ImageSource.siteIcon;
		return app.TilePictures._refreshFromSite(tile, true);
	});
};
// Whether Refresh makes the tile's picture some other way than with a screenshot: an icon, a letter tile, or the
// user's own picture (kept). A tile whose own picture is gone (its address changed) gets a screenshot again.
app.TilePictures._hasOwnPicture = function(tile){
	const ImageSource = QDCommon.ImageSource;
	return tile.imageSource == ImageSource.siteIcon || tile.imageSource == ImageSource.letter || app.TilePictures._hasUserPicture(tile);
};
// Whether the tile shows a picture the user chose: a file, or an icon from the icon picker. Nothing replaces it but the user.
app.TilePictures._hasUserPicture = function(tile){
	const ImageSource = QDCommon.ImageSource;
	return (tile.imageSource == ImageSource.file || tile.imageSource == ImageSource.icon) && QDCommon.hasPicture(tile);
};
// Refresh of a tile with its own picture: the title from the page, and the same kind of picture again. A site icon
// tile gets the site's best icon; when the site has none it keeps its picture, or gets a letter tile if it has no
// picture yet or the icon was just asked for (isNewIcon). A letter tile is drawn again; the user's own picture and a
// kept picture stay. found: the site's icons when they were looked for already (Platform.findSiteIcons).
app.TilePictures._refreshFromSite = async function(tile, isNewIcon, found){
	const ImageSource = QDCommon.ImageSource;
	if(!found) found = await app.Platform.findSiteIcons(tile.url, true);
	let picture = null; // none: the picture stays as it is
	const oldTitle = tile.title;
	if(found.title && tile.titleLocked != true) tile.title = found.title;
	if(!app.TilePictures._keepsPicture(tile)){
		if(tile.imageSource == ImageSource.siteIcon){
			if(found.icons.length) picture = found.icons[0].picture;
			else if(isNewIcon || !QDCommon.hasPicture(tile)) picture = await app.Platform.letterPicture(tile.url, tile.title);
		} else if(tile.imageSource == ImageSource.letter){
			picture = await app.Platform.letterPicture(tile.url, tile.title);
		}
		if(picture && !await app.Images.setTileImage(tile, picture)) picture = null; // Refused by storage: as it was
	}
	app.TilePictures._saved(tile, oldTitle);
	return { url: tile.url, title: tile.title, picture };
};
/** Capture page. @param {Tile} tile @returns {Promise<object|null>} */
app.TilePictures.capturePage = function(tile){
	const TileType = QDCommon.TileType;
	return app.TilePictures._loadOnce(tile, () => {
		switch(tile.type){
			case TileType.folder: { // The folder's own dial page
				const withParents = app.Tiles.getTileWithParents(tile.id);
				if(!withParents) return null;
				const path = withParents.slice(1).map(each => '/' + each.title).join('');
				return app.SiteInfos.fromNewTab(QDCommon.DIAL_PAGE + '?path=' + encodeURIComponent(path)).then(async infos => { // folder names may hold & # ? or %
					if(await app.Images.setTileImage(tile, infos ? infos.picture : null)) delete tile.imageSource; // Its own page now, or the folder picture
					app.Tiles.save();
					return { title: tile.title };
				});
			}
			case TileType.bookmark:
				return app.SiteInfos.fromNewTab(tile.url).then(infos => app.TilePictures._applySiteInfos(tile, infos));
		}
		return null;
	});
};
