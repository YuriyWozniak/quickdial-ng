// Quick Dial NG — background page: tile pictures. One storage key per tile ("img_<bookmarkId>"),
// WebP encoded and loaded on demand. In the tile tree, tile.image is '1' (stored), '0' (no picture
// could be made) or absent.
app.Images = {};
app.Images._cache = new Map();
app.Images.QUALITY = QDCommon.WEBP_QUALITY; // Screenshots (SiteInfos) too
app.Images.MAX_SIZE = QDCommon.IMAGE_MAX_SIZE; // Longest side in pixels for imported/uploaded images
app.Images.storageKey = QDCommon.tilePictureKey;
// A tile's picture is the picture itself, as a data URL. An address would have the dial ask its server on every new
// tab, and a backup's "images" can hold anything. No quote, backslash or space in it either: the pages put it in
// url("...") as it is, where a quote would end it and let an address follow.
app.Images.PICTURE = /^data:image\/[\w.+-]+[;,][^"\\\s]*$/;
app.Images.isPicture = image => typeof image == 'string' && app.Images.PICTURE.test(image);

// The size of a tile picture: pages are drawn at PREVIEW_WIDTH, the height follows the tile shape (SiteInfos draws pages
// at this size, SiteIcons its icons and letter tiles); pictures are stored at CANVAS_SCALE of it
app.Images.PREVIEW_WIDTH = 1200;
app.Images.CANVAS_SCALE = 0.5;
app.Images.pictureSize = function(){
	const width = app.Images.PREVIEW_WIDTH;
	return { width, height: width * QDCommon.tileRatio(app.settings.grid) };
};
// A canvas at CANVAS_SCALE of `size`, scaled so drawing uses the coordinates of `size` (ctx.restore() once drawn)
app.Images.canvas = function(size){
	const canvas = document.createElement('canvas');
	canvas.style.width = size.width + 'px';
	canvas.style.height = size.height + 'px';
	canvas.width = size.width * app.Images.CANVAS_SCALE;
	canvas.height = size.height * app.Images.CANVAS_SCALE;
	const ctx = canvas.getContext('2d');
	ctx.clearRect(0, 0, size.width, size.height);
	ctx.save();
	ctx.scale(app.Images.CANVAS_SCALE, app.Images.CANVAS_SCALE);
	return { canvas, ctx };
};

app.Images.unwrap = QDCommon.fromCssUrl; // 'url("data:...")' -> 'data:...'
app.Images.get = function(ids){ // Promise<{ id: dataUrl }>
	const result = {};
	const missing = [];
	for(const id of ids || []){
		if(app.Images._cache.has(id)) result[id] = app.Images._cache.get(id);
		else missing.push(id);
	}
	if(missing.length == 0) return Promise.resolve(result);
	return browser.storage.local.get(missing.map(app.Images.storageKey)).then(data => {
		for(const id of missing){
			const image = data[app.Images.storageKey(id)];
			if(image){
				app.Images._cache.set(id, image);
				result[id] = image;
			}
		}
		return result;
	});
};
app.Images.cached = id => app.Images._cache.get(id) || null; // A picture already in memory, or null (the dial reads it at once)
app.Images.clearCache = function(){ app.Images._cache.clear(); };
app.Images.set = function(id, image){
	app.Images._cache.set(id, image);
	// In this order: no page finds the new picture with a copy of the old one
	return Promise.all([app.Platform.forgetTileCopies([id]), browser.storage.local.set({ [app.Images.storageKey(id)]: image })]).then(() => {});
};
app.Images.remove = function(ids){
	if(ids.length == 0) return Promise.resolve();
	for(const id of ids) app.Images._cache.delete(id);
	return Promise.all([app.Platform.forgetTileCopies(ids), browser.storage.local.remove(ids.map(app.Images.storageKey))]).then(() => {});
};
app.Images.idsInTree = function(root){ // Ids of a tile and its descendants that have a stored picture
	const ids = [];
	(function collect(tile){
		if(!tile) return;
		if(tile.id && QDCommon.hasPicture(tile)) ids.push(tile.id);
		if(tile.children) for(const child of tile.children) collect(child);
	})(root);
	return ids;
};
app.Images.removeTree = function(root){ // Remove stored images of a tile and all its descendants
	return app.Images.remove(app.Images.idsInTree(root));
};
/** Sets (or clears) the picture of a tile: image is a data URL or url(...) of one, '0' (none could be made) or nothing
 * (none). Anything else is no picture either (Images.isPicture), so every way to a tile's picture is checked here.
 * A picture storage refuses is not the tile's: it keeps the one it had, or gets '0' when it had none (no picture
 * would have the dial ask for one again and again). Rejects with storage's error then; the import needs to know.
 * A picture storage doesn't remove is only logged: the tile has none all the same.
 * @param {Tile} tile @param {string|null} image @returns {Promise<void>} */
app.Images.storeTileImage = function(tile, image){
	const { stored, none } = QDCommon.PictureMark;
	image = app.Images.unwrap(image);
	if(image != none && image != stored && !app.Images.isPicture(image)) image = null;
	const hadImage = QDCommon.hasPicture(tile);
	if(!image || image == none || image == stored){
		if(image == stored) return Promise.resolve(); // Unchanged, already stored
		if(image == none) tile.image = none;
		else delete tile.image;
		if(!hadImage) return Promise.resolve();
		return app.Images.remove([tile.id]).catch(e => { console.error('Quick Dial NG: a tile picture was left in storage', e); });
	}
	tile.image = stored;
	if(app.Images._cache.get(tile.id) == image) return Promise.resolve();
	return app.Images.set(tile.id, image).catch(e => {
		if(app.Images._cache.get(tile.id) === image){ // Not replaced by a newer picture meanwhile
			app.Images._cache.delete(tile.id); // What storage still holds (the old picture) is read again
			tile.image = hadImage ? stored : none;
		}
		throw e;
	});
};
/** The same for whoever goes on, stored or not (the tile shows what is stored, and the failure is logged): resolves with
 * false when storage refused the picture, so the tile is as it was (or '0'); never rejects. Wait for it before the tree
 * is saved, so it is saved as it ends.
 * @param {Tile} tile @param {string|null} image @returns {Promise<boolean>} */
app.Images.setTileImage = function(tile, image){
	return app.Images.storeTileImage(tile, image).then(() => true, e => {
		console.error('Quick Dial NG: storage refused a tile picture', e);
		return false;
	});
};
app.Images.toWebp = QDCommon.toWebp; // (dataUrl, maxSize): see js/common.js
app.Images.CONVERT_AT_ONCE = 4; // extractFromTree: this many pictures are decoded and encoded again at the same time
/** Moves inline pictures (the original Quick Dial's data) or the pictures of a backup ({ bookmark id: data URL }) into
 * the store, CONVERT_AT_ONCE at a time. A tile marked as having a picture that isn't there gets none (it is made again).
 * Rejects when one can't be stored: the pictures stored before stay.
 * @param {Tile} root @param {Object<string, string>} [images] @returns {Promise<void>} */
app.Images.extractFromTree = function(root, images){
	const jobs = [];
	(function walk(tile){
		if(!tile) return;
		if(tile.id){
			let image = images ? images[tile.id] : null;
			if(!image && tile.image && tile.image != QDCommon.PictureMark.none && !QDCommon.hasPicture(tile)) image = tile.image;
			if(image) jobs.push({ tile, image: app.Images.unwrap(image) });
			else if(QDCommon.hasPicture(tile)) delete tile.image;
		}
		if(tile.children) for(const child of tile.children) walk(child);
	})(root);
	const store = job => app.Platform.toWebp(job.image, app.Images.MAX_SIZE).then(webp => app.Images.storeTileImage(job.tile, webp));
	return QDCommon.forEachAtOnce(jobs, app.Images.CONVERT_AT_ONCE, store);
};
