// Quick Dial NG — background page: a site's own icon as a tile picture ("Site icon"), and a letter tile for a
// site that has none. The icons come from the site itself, never from a favicon service (which would learn every
// address on the dial): the page's <link rel="icon"> and apple-touch icons, its web app manifest, and /favicon.ico.
// Each icon is drawn centred on a transparent picture in the tiles' proportions, so the tile's own colour shows
// around it. Neither function rejects: a site that can't be reached has no icons.
app.SiteIcons = {};

app.SiteIcons.MAX_ICON_BYTES = 1024 * 1024; // Larger files are skipped: no real icon is that big
app.SiteIcons.MAX_PAGE_BYTES = 5 * 1024 * 1024; // A larger page or manifest is not read: the address is a file to download, not a page with icons
app.SiteIcons.MAX_DOWNLOADS = 6; // At most this many icons are downloaded per site, the most promising first
app.SiteIcons.ICON_SHARE = 0.56; // The icon's side, as a share of the picture's shorter side (the folder of img/folder.svg has the same)
app.SiteIcons.ICON_ON_SQUARE = 0.6; // An icon on a rounded square (the icon picker's Background): its side, as a share of the square's
app.SiteIcons.VECTOR_SIZE = 1024; // The size an SVG icon counts as when the icons are ranked
// What an icon's size is guessed to be before it is downloaded, when the page doesn't say
app.SiteIcons.GUESSED_SIZE = Object.freeze({ appleTouch: 180, link: 32, favicon: 32 });
// The letter tile: a rounded square in a colour of its own for each site, with the site's first letter
app.SiteIcons.LETTER_RADIUS = 0.2; // Corner radius, as a share of the square's side
app.SiteIcons.LETTER_FONT_SHARE = 0.58; // Height of the letter, as a share of the square's side
app.SiteIcons.LETTER_SATURATION = 45; // The square's colour: a hue from the site's name, at this saturation and lightness (%)
app.SiteIcons.LETTER_LIGHTNESS = 42;
app.SiteIcons.LETTER_COLOR = '#ffffff';
app.SiteIcons.LETTER_FONT = 'system-ui, "Segoe UI", sans-serif';

/**
 * @typedef {object} SiteIcon an icon of a site, drawn as a tile picture
 * @property {string} picture WebP data URL in the tiles' proportions
 * @property {number} width the icon's own size in pixels (0 for an SVG icon)
 * @property {number} height
 * @property {boolean} isVector an SVG icon: sharp at any size
 */
/**
 * The icons of the site at url, best first (SVG, then the largest), and the page's title.
 * Resolves with { title: null, icons: [] } for an address that isn't a web page or can't be reached.
 * onlyBest: only the best icon is drawn as a tile picture, and `icons` holds just that one (a tile takes no other;
 * Properties shows them all to choose from).
 * @param {string} url @param {boolean} [onlyBest] @returns {Promise<{ title: string|null, icons: SiteIcon[] }>}
 */
app.SiteIcons.find = async function(url, onlyBest){
	const SiteIcons = app.SiteIcons;
	if(!/^https?:\/\//i.test(url || '')) return { title: null, icons: [] };
	try {
		const page = await SiteIcons._readPage(url);
		const loaded = await Promise.all(page.candidates.slice(0, SiteIcons.MAX_DOWNLOADS).map(candidate => SiteIcons._load(candidate, page.url)));
		const seen = new Set(), icons = [];
		for(const icon of loaded){
			if(!icon || seen.has(icon.dataUrl)) continue; // The same file under two names
			seen.add(icon.dataUrl);
			icons.push(icon);
		}
		icons.sort((first, second) => SiteIcons._rank(second) - SiteIcons._rank(first));
		const choice = icon => ({ picture: SiteIcons._compose(icon), width: icon.isVector ? 0 : icon.width, height: icon.isVector ? 0 : icon.height, isVector: icon.isVector });
		return { title: page.title, icons: (onlyBest ? icons.slice(0, 1) : icons).map(choice) };
	} catch(e) {
		console.warn('Quick Dial NG: no site icons for ' + url, e);
		return { title: null, icons: [] };
	}
};

/**
 * A letter tile for a site, for one without an icon: the first letter of its host on a rounded square, in a
 * colour worked out from the host, so a site always gets the same one.
 * @param {string} url @param {string} [title] used when the address has no host @returns {string} WebP data URL
 */
app.SiteIcons.letter = function(url, title){
	const SiteIcons = app.SiteIcons;
	let name = '';
	try { name = new URL(url).hostname.replace(/^www\./i, ''); } catch(e) {}
	name = name || (title || '').trim() || '?';
	const letter = Array.from(name)[0].toLocaleUpperCase();
	let hue = 0;
	for(const character of name) hue = (hue * 31 + (character.codePointAt(0) || 0)) % 360;
	const { canvas, ctx, side } = SiteIcons._pictureCanvas();
	const top = SiteIcons._square(canvas, ctx, side, 'hsl(' + hue + ' ' + SiteIcons.LETTER_SATURATION + '% ' + SiteIcons.LETTER_LIGHTNESS + '%)');
	ctx.fillStyle = SiteIcons.LETTER_COLOR;
	ctx.font = '600 ' + Math.round(side * SiteIcons.LETTER_FONT_SHARE) + 'px ' + SiteIcons.LETTER_FONT;
	ctx.textAlign = 'center';
	const metrics = ctx.measureText(letter); // Centred on the letter's own height, not on the line's
	ctx.fillText(letter, canvas.width / 2, top + (side + metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2);
	return canvas.toDataURL('image/webp', app.Images.QUALITY);
};

/**
 * An icon of the icon picker (Properties › Picture › Icon) as a tile picture, drawn the way a site's icon is, on a
 * rounded square of the colour `background` if it has one. Resolves with null for anything that isn't a picture.
 * @param {{ image: string, width: number, height: number, isVector: boolean, background?: string|null }} icon
 *   image: a data URL; width, height: its size in pixels (at most VECTOR_SIZE)
 * @returns {Promise<string|null>} WebP data URL
 */
app.SiteIcons.drawIcon = async function(icon){
	const SiteIcons = app.SiteIcons;
	if(!icon || typeof icon.image != 'string' || !icon.image.startsWith('data:image/')) return null;
	const width = Math.round(+icon.width), height = Math.round(+icon.height);
	if(!(width > 0 && height > 0 && Math.max(width, height) <= SiteIcons.VECTOR_SIZE)) return null;
	const background = typeof icon.background == 'string' && QDCommon.HEX_COLOR.test(icon.background) ? icon.background : null;
	const image = new Image();
	image.src = icon.image;
	try { await image.decode(); } catch(e) { return null; }
	return SiteIcons._compose({ image, width, height, isVector: icon.isVector === true }, background);
};

// A transparent canvas of a tile picture (as stored: app.Images.pictureSize at its CANVAS_SCALE) and the side of the icon on it
app.SiteIcons._pictureCanvas = function(){
	const size = app.Images.pictureSize(), scale = app.Images.CANVAS_SCALE;
	const canvas = document.createElement('canvas');
	canvas.width = Math.round(size.width * scale);
	canvas.height = Math.round(size.height * scale);
	const ctx = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d'));
	return { canvas, ctx, side: Math.round(Math.min(canvas.width, canvas.height) * app.SiteIcons.ICON_SHARE) };
};
// The rounded square of a letter tile, or behind an icon, in the middle of the picture: answers its top
app.SiteIcons._square = function(canvas, ctx, side, color){
	const top = Math.round((canvas.height - side) / 2);
	ctx.fillStyle = color;
	ctx.beginPath();
	ctx.roundRect(Math.round((canvas.width - side) / 2), top, side, side, side * app.SiteIcons.LETTER_RADIUS);
	ctx.fill();
	return top;
};
// An icon as a tile picture: centred, ICON_SHARE of the picture's shorter side. An icon smaller than that is
// enlarged by whole pixels without smoothing, so it stays sharp (and may stay a little smaller). background: the
// colour of a rounded square drawn behind the icon, which then takes ICON_ON_SQUARE of it; none: transparent.
app.SiteIcons._compose = function(icon, background){
	const { canvas, ctx, side: pictureSide } = app.SiteIcons._pictureCanvas();
	let side = pictureSide;
	if(background){
		app.SiteIcons._square(canvas, ctx, pictureSide, background);
		side = Math.round(pictureSide * app.SiteIcons.ICON_ON_SQUARE);
	}
	const longest = Math.max(icon.width, icon.height);
	let scale = side / longest;
	if(!icon.isVector && longest < side){
		scale = Math.floor(side / longest);
		ctx.imageSmoothingEnabled = false;
	} else {
		ctx.imageSmoothingQuality = 'high';
	}
	const width = Math.round(icon.width * scale), height = Math.round(icon.height * scale);
	ctx.drawImage(icon.image, Math.round((canvas.width - width) / 2), Math.round((canvas.height - height) / 2), width, height);
	return canvas.toDataURL('image/webp', app.Images.QUALITY);
};
// How good an icon is: SVG first, then the larger
app.SiteIcons._rank = icon => icon.isVector ? app.SiteIcons.VECTOR_SIZE : Math.min(icon.width, icon.height);

// The page's title and the icons to try, the most promising first: the icons the page links to, its manifest's,
// then /favicon.ico. Each candidate is { href, size }, size being what the page says (or a guess, see GUESSED_SIZE).
// Also answers `url`: the address the page came from, after redirects.
app.SiteIcons._readPage = async function(url){
	const SiteIcons = app.SiteIcons, Guessed = SiteIcons.GUESSED_SIZE;
	const candidates = [];
	let title = null, pageUrl = url;
	const page = await SiteIcons._download(url, SiteIcons.MAX_PAGE_BYTES);
	if(page){
		pageUrl = page.url;
		const doc = new DOMParser().parseFromString(app.Download.decodePage(page.bytes, page.type), 'text/html');
		title = (doc.title || '').trim() || null;
		const baseElement = doc.querySelector('base[href]');
		const base = (baseElement && SiteIcons._resolve(baseElement.getAttribute('href'), pageUrl)) || pageUrl;
		for(const link of doc.querySelectorAll('link[rel][href]')){
			const rel = (link.getAttribute('rel') || '').toLowerCase().split(/\s+/);
			const isAppleTouch = rel.includes('apple-touch-icon') || rel.includes('apple-touch-icon-precomposed');
			if(!isAppleTouch && !rel.includes('icon')) continue; // "shortcut icon" counts; mask-icon (one colour, for Safari) doesn't
			const href = SiteIcons._resolve(link.getAttribute('href'), base);
			if(href) candidates.push({ href, size: SiteIcons._declaredSize(link.getAttribute('sizes'), link.getAttribute('type'), href, isAppleTouch ? Guessed.appleTouch : Guessed.link) });
		}
		const manifestLink = doc.querySelector('link[rel~="manifest" i][href]');
		const manifestUrl = manifestLink && SiteIcons._resolve(manifestLink.getAttribute('href'), base);
		if(manifestUrl) candidates.push(...await SiteIcons._manifestIcons(manifestUrl, pageUrl));
	}
	const favicon = SiteIcons._resolve('/favicon.ico', pageUrl);
	if(favicon) candidates.push({ href: favicon, size: Guessed.favicon });
	candidates.sort((first, second) => second.size - first.size); // Equal sizes keep the page's order
	const hrefs = new Set();
	return { title, url: pageUrl, candidates: candidates.filter(candidate => !hrefs.has(candidate.href) && hrefs.add(candidate.href)) };
};
// The icons of a web app manifest, but those made to be drawn in one colour only (purpose "monochrome")
app.SiteIcons._manifestIcons = async function(manifestUrl, pageUrl){
	const SiteIcons = app.SiteIcons;
	const download = await SiteIcons._download(manifestUrl, SiteIcons.MAX_PAGE_BYTES, pageUrl);
	let manifest = null;
	try { manifest = download && JSON.parse(new TextDecoder().decode(download.bytes)); } catch(e) {} // Not JSON: no icons
	if(!manifest || !Array.isArray(manifest.icons)) return [];
	const candidates = [];
	for(const icon of manifest.icons){
		if(!icon || typeof icon.src != 'string') continue;
		const purposes = String(icon.purpose || 'any').toLowerCase().split(/\s+/);
		if(!purposes.includes('any') && !purposes.includes('maskable')) continue;
		const href = SiteIcons._resolve(icon.src, manifestUrl);
		if(href) candidates.push({ href, size: SiteIcons._declaredSize(icon.sizes, icon.type, href, SiteIcons.GUESSED_SIZE.link) });
	}
	return candidates;
};
// The size of an icon as the page declares it: the largest of its sizes ("16x16 32x32"), or VECTOR_SIZE for SVG
app.SiteIcons._declaredSize = function(sizes, type, href, guess){
	if(/svg/i.test(type || '') || /\.svg([?#]|$)/i.test(href)) return app.SiteIcons.VECTOR_SIZE;
	let largest = 0;
	for(const match of String(sizes || '').matchAll(/(\d+)x(\d+)/gi)) largest = Math.max(largest, Math.min(+match[1], +match[2]));
	return largest || guess;
};
// An address from a page, made absolute. Only web addresses and pictures written in the page (data:image/) are kept.
app.SiteIcons._resolve = function(href, base){
	if(!href) return null;
	try {
		const url = new URL(href.trim(), base);
		if(url.protocol == 'http:' || url.protocol == 'https:' || url.href.startsWith('data:image/')) return url.href;
	} catch(e) {}
	return null;
};

// Downloads an icon and decodes it. Resolves with { image, dataUrl, width, height, isVector }, or with null when it
// isn't a picture that can be drawn (a missing icon often comes back as a web page), or is too large.
// pageUrl: the page that names it.
app.SiteIcons._load = async function(candidate, pageUrl){
	const SiteIcons = app.SiteIcons;
	const download = await SiteIcons._download(candidate.href, SiteIcons.MAX_ICON_BYTES, pageUrl);
	if(!download || download.bytes.length == 0) return null;
	let blob = new Blob([download.bytes], { type: download.type.split(';')[0].trim().toLowerCase() }); // The type without its parameters, as fetch's blob() has it
	const isVector = /svg/i.test(blob.type) || (!blob.type.startsWith('image/') && /\.svg([?#]|$)/i.test(candidate.href));
	if(isVector && !/svg/i.test(blob.type)) blob = new Blob([blob], { type: 'image/svg+xml' }); // SVG served as text: drawn only with its own type
	const dataUrl = await new Promise(resolve => {
		const reader = new FileReader();
		reader.onload = () => resolve(String(reader.result));
		reader.onerror = () => resolve('');
		reader.readAsDataURL(blob);
	});
	const image = new Image();
	const sizedSvg = isVector ? SiteIcons._sizedSvg(app.Download.decodePage(download.bytes, download.type)) : null;
	image.src = sizedSvg ? 'data:image/svg+xml,' + encodeURIComponent(sizedSvg) : dataUrl;
	try { await image.decode(); } catch(e) { return null; } // Not a picture. An SVG icon's scripts never run: it is only drawn.
	let { naturalWidth: width, naturalHeight: height } = image;
	if(isVector){ // Sharp at any size: its longest side counts as VECTOR_SIZE
		const longest = Math.max(width, height) || 1, sideOf = side => Math.max(1, Math.round((side || longest) / longest * SiteIcons.VECTOR_SIZE));
		[width, height] = [sideOf(width), sideOf(height)];
	}
	return width && height ? { image, dataUrl, width, height, isVector } : null;
};
// An SVG file that names no size of its own (or one in %), with that of its viewBox written in: without one, Firefox draws it
// on a canvas as if it were 300×150, and a square icon comes out half as wide. Null when the file is fine as it is.
app.SiteIcons._sizedSvg = function(markup){
	const root = new DOMParser().parseFromString(markup, 'image/svg+xml').documentElement;
	const isSize = name => /^\s*[\d.]+\s*[a-z]*\s*$/i.test(root.getAttribute(name) || '');
	if(root.localName != 'svg' || isSize('width') || isSize('height')) return null;
	const [, , width, height] = (root.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
	if(!(width > 0 && height > 0)) return null;
	const scale = app.SiteIcons.VECTOR_SIZE / Math.max(width, height);
	root.setAttribute('width', String(width * scale));
	root.setAttribute('height', String(height * scale));
	return new XMLSerializer().serializeToString(root);
};
// Downloads href without telling the site where the address came from. See app.Download.get.
// The user's cookies go with the page itself, and with what the page (pageUrl) names on its own host: the icons a
// site shows when logged in. An address on another host is asked for without them, and so is one of its own that
// sends on elsewhere: a page on the dial could otherwise have the browser ask any site as the signed-in user.
app.SiteIcons._download = async function(href, maxBytes, pageUrl){
	const get = request => app.Download.get(href, { maxBytes, request: { referrerPolicy: 'no-referrer', ...request } });
	if(!pageUrl) return get({ credentials: 'include' });
	const own = app.SiteIcons._isSameHost(href, pageUrl) ? await get({ credentials: 'include', redirect: 'error' }) : null;
	return own || get({ credentials: 'omit' });
};
app.SiteIcons._isSameHost = function(href, pageUrl){
	try { return new URL(href).hostname == new URL(pageUrl).hostname; } catch(e) { return false; }
};
