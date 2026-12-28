// Quick Dial NG — background page: tile pictures. One storage key per node ("img_<bookmarkId>"),
// WebP encoded and loaded on demand. In the node tree, node.image is '1' (stored), '0' (no picture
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
	return browser.storage.local.set({ [app.Images.storageKey(id)]: image });
};
app.Images.remove = function(ids){
	if(ids.length == 0) return Promise.resolve();
	for(const id of ids) app.Images._cache.delete(id);
	return browser.storage.local.remove(ids.map(app.Images.storageKey));
};
app.Images.idsInTree = function(gridNode){ // Ids of a node and its descendants that have a stored picture
	const ids = [];
	(function collect(node){
		if(!node) return;
		if(node.id && QDCommon.hasPicture(node)) ids.push(node.id);
		if(node.children) for(const child of node.children) collect(child);
	})(gridNode);
	return ids;
};
app.Images.removeTree = function(gridNode){ // Remove stored images of a node and all its descendants
	return app.Images.remove(app.Images.idsInTree(gridNode));
};
/** Sets (or clears) the picture of a node: image is a data URL or url(...) of one, '0' (none could be made) or nothing
 * (none). Anything else is no picture either (Images.isPicture), so every way to a tile's picture is checked here.
 * A picture storage refuses is not the node's: it keeps the one it had, or gets '0' when it had none (no picture
 * would have the dial ask for one again and again). Rejects with storage's error then; the import needs to know.
 * A picture storage doesn't remove is only logged: the node has none all the same.
 * @param {GridNode} gridNode @param {string|null} image @returns {Promise<void>} */
app.Images.storeNodeImage = function(gridNode, image){
	const { stored, none } = QDCommon.PictureMark;
	image = app.Images.unwrap(image);
	if(image != none && image != stored && !app.Images.isPicture(image)) image = null;
	const hadImage = QDCommon.hasPicture(gridNode);
	if(!image || image == none || image == stored){
		if(image == stored) return Promise.resolve(); // Unchanged, already stored
		if(image == none) gridNode.image = none;
		else delete gridNode.image;
		if(!hadImage) return Promise.resolve();
		return app.Images.remove([gridNode.id]).catch(e => { console.error('Quick Dial NG: a tile picture was left in storage', e); });
	}
	gridNode.image = stored;
	if(app.Images._cache.get(gridNode.id) == image) return Promise.resolve();
	return app.Images.set(gridNode.id, image).catch(e => {
		if(app.Images._cache.get(gridNode.id) === image){ // Not replaced by a newer picture meanwhile
			app.Images._cache.delete(gridNode.id); // What storage still holds (the old picture) is read again
			gridNode.image = hadImage ? stored : none;
		}
		throw e;
	});
};
/** The same for whoever goes on, stored or not (the tile shows what is stored, and the failure is logged): resolves with
 * false when storage refused the picture, so the node is as it was (or '0'); never rejects. Wait for it before the tree
 * is saved, so it is saved as it ends.
 * @param {GridNode} gridNode @param {string|null} image @returns {Promise<boolean>} */
app.Images.setNodeImage = function(gridNode, image){
	return app.Images.storeNodeImage(gridNode, image).then(() => true, e => {
		console.error('Quick Dial NG: storage refused a tile picture', e);
		return false;
	});
};
app.Images.toWebp = QDCommon.toWebp; // (dataUrl, maxSize): see js/common.js
app.Images.CONVERT_AT_ONCE = 4; // extractFromTree: this many pictures are decoded and encoded again at the same time
/** Moves inline pictures (the original Quick Dial's data) or the pictures of a backup ({ bookmark id: data URL }) into
 * the store, CONVERT_AT_ONCE at a time. A tile marked as having a picture that isn't there gets none (it is made again).
 * Rejects when one can't be stored: the pictures stored before stay.
 * @param {GridNode} gridNode @param {Object<string, string>} [images] @returns {Promise<void>} */
app.Images.extractFromTree = function(gridNode, images){
	const jobs = [];
	(function walk(node){
		if(!node) return;
		if(node.id){
			let image = images ? images[node.id] : null;
			if(!image && node.image && node.image != QDCommon.PictureMark.none && !QDCommon.hasPicture(node)) image = node.image;
			if(image) jobs.push({ node, image: app.Images.unwrap(image) });
			else if(QDCommon.hasPicture(node)) delete node.image;
		}
		if(node.children) for(const child of node.children) walk(child);
	})(gridNode);
	const store = job => app.Platform.toWebp(job.image, app.Images.MAX_SIZE).then(webp => app.Images.storeNodeImage(job.node, webp));
	return QDCommon.forEachAtOnce(jobs, app.Images.CONVERT_AT_ONCE, store);
};
