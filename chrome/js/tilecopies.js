// Quick Dial NG for Chrome — the dial page: the tiles' pictures as copies in the size of their tiles. Chrome decodes a
// tab's pictures before it shows the dial, and small ones take it a fraction of the time. The service worker makes and
// stores the copies (app.TileCopies in js/background.js); this page shows them, and asks for those it lacks once the
// dial is drawn.
/* exported QDTileCopies */
// eslint-disable-next-line no-var -- a window property: js/dial.js looks for it
var QDTileCopies = {
	LARGER: 1.1, // A tile this much larger than the box its copy was made for shows the picture itself, and gets a new copy
	SMALLER: 0.5, // ...and one at most this large a share of it gets a smaller copy
	RESIZE_REST: 300, // ms a window's size must rest before the copies are looked at again
	_boxes: new Map(), // tile id -> the box its stored copy was made for
	_entries: [], // The tiles reviewed last: [{ link, tile }]
	/** The pictures to show, copies where there are some. Never rejects.
	 * @param {string[]} ids @returns {Promise<Object<string, string>>} { tile id: data URL } */
	async read(ids){
		const stored = await browser.storage.local.get(ids.map(QDCommon.tileCopyKey)).catch(() => ({})), copies = {};
		for(const id of ids){
			const copy = stored[QDCommon.tileCopyKey(id)];
			if(copy) QDTileCopies._boxes.set(id, copy.box);
			else QDTileCopies._boxes.delete(id);
			if(copy && copy.picture) copies[id] = copy.picture;
		}
		const others = ids.filter(id => !copies[id]);
		return others.length ? Object.assign(copies, await dialPage.readFullPictures(others)) : copies;
	},
	/** Looks whether the copies fit the tiles they were just shown on. Where a tile is larger by now, the picture itself
	 * takes the copy's place at once; new copies are for the next drawing.
	 * @param {{ link: HTMLElement, tile: object }[]} entries */
	async review(entries){
		QDTileCopies._entries = entries;
		const { LARGER, SMALLER, _boxes } = QDTileCopies, wanted = {}, tooSmall = [];
		for(const entry of entries){
			const { id } = entry.tile, made = _boxes.get(id), box = QDTileCopies._boxOf(entry.link.firstChild);
			if(entry.link.tile != entry.tile || !box.width || !box.height) continue;
			const isLarger = !!made && (box.width > made.width * LARGER || box.height > made.height * LARGER || box.fit != made.fit);
			const isSmaller = !!made && box.width < made.width * SMALLER && box.height < made.height * SMALLER;
			if(made && !isLarger && !isSmaller) continue;
			wanted[id] = box;
			_boxes.set(id, box); // Asked for once
			if(isLarger) tooSmall.push(entry);
		}
		if(tooSmall.length) dialGrid.showImages(tooSmall, await dialPage.readFullPictures(tooSmall.map(entry => entry.tile.id)));
		if(Object.keys(wanted).length) requestIdleCallback(() => { QDClient.makeTileCopies(wanted).catch(() => {}); });
	},
	_boxOf(panel){ // The box a picture fills, in the pixels of the screen
		const pixels = size => Math.round(size * window.devicePixelRatio);
		return { width: pixels(panel.offsetWidth), height: pixels(panel.offsetHeight), fit: getComputedStyle(panel).backgroundSize };
	}
};
(function(){
	let resting = null;
	window.addEventListener('resize', () => {
		clearTimeout(resting);
		resting = setTimeout(() => { QDTileCopies.review(QDTileCopies._entries); }, QDTileCopies.RESIZE_REST);
	});
})();
