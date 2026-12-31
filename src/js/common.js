// Quick Dial NG — values and helpers shared by the background page and the extension pages (QDCommon),
// and the pages' message client (QDClient). Loaded before the other scripts of each page (see manifest.json
// and the html files). Helpers that need a page's own DOM (dialogs, tabs, forms) live in js/ui.js instead.
/** Rows and columns: those of Settings (settings.grid), or a folder's own (the folder tile's `grid`).
 * @typedef {{ rows: number, columns: number }} GridSize */
/* exported QDCommon */
// eslint-disable-next-line no-var -- a global shared by the page's other scripts
var QDCommon = Object.freeze({
	// Message commands between the background page (js/background/) and the pages.
	// 16, 202 and 208 (Settings and Import asked for by the dial or sent to it) are unused since 0.5.0:
	// the menus' items open the Settings tab themselves.
	Commands: Object.freeze({
		getSettings: 0,
		setSettings: 1,
		getFolder: 2,
		getTileById: 3,
		updateTile: 4,
		moveTile: 5,
		createBookmark: 6,
		createFolder: 7,
		deleteTile: 8,
		refreshTile: 9,
		capturePage: 10,
		getImages: 11,
		exportData: 12,
		importData: 13,
		getThemes: 14,
		setThemes: 15,
		findSiteIcons: 17,
		useSiteIcon: 18,
		applyTilePicture: 19,
		drawIcon: 20,
		iconSets: 21,
		iconSet: 22,
		downloadIconSet: 23,
		removeIconSet: 24,
		getTileFolders: 25,
		remakeLostPicture: 26,
		makeTileCopies: 27,
		settingsChanged: 100,
		tilesChanged: 101,
		menuCreateBookmark: 200,
		menuCreateFolder: 201,
		menuEditProperties: 203,
		menuRefreshTile: 204,
		menuCapturePage: 206,
		menuDeleteTile: 207,
		showSettingsSection: 209,
		menuUseSiteIcon: 210
	}),
	// Kinds of cell in the grid (tile.type)
	TileType: Object.freeze({
		back: -1,
		empty: 0,
		folder: 1,
		bookmark: 2
	}),
	// Where a tile opens its site or folder (grid.openBookmarkMethod, grid.openFolderMethod)
	OpenIn: Object.freeze({
		thisTab: 0,
		newTab: 1
	}),
	// How a picture fills its box (applyImageMode): backgroundMode, grid.backIconMode, grid.folderIconMode and
	// a tile's imageMode. `inherit` is a tile's "Default" (defaultImageMode).
	ImageMode: Object.freeze({
		inherit: -1,
		stretch: 0,
		cover: 1,
		contain: 2,
		original: 3
	}),
	// Where a tile's picture comes from (tile.imageSource): Refresh makes the same kind of picture again.
	// A tile without one shows a screenshot of its page (`page` is never stored).
	ImageSource: Object.freeze({
		page: 0,
		siteIcon: 1, // the site's own icon (js/background/siteicons.js)
		letter: 2, // a letter tile, for a site without an icon
		file: 3, // a picture the user chose, dropped or pasted: Refresh keeps it
		icon: 4 // an icon of the icon picker's sets (js/background/iconsets.js), chosen in Properties: Refresh keeps it
	}),
	// The picture a new tile gets (grid.newTilePicture), and what Settings › Tiles › Apply to tiles makes
	TilePicture: Object.freeze({
		page: 0, // a screenshot of the page
		siteIcon: 1, // the site's icon, or a letter tile when it has none
		siteIconOrPage: 2 // the site's icon, or a screenshot when it has none
	}),

	DIAL_PAGE: '/dial.html',
	// The built-in Back and folder pictures, as CSS values like the settings hold them
	BACK_ICON: 'url(/img/back.svg)',
	FOLDER_ICON: 'url(/img/folder.svg)',
	// A picture setting's value that stands for the picture as it is, kept elsewhere (pictures can be megabytes): in
	// the stored settings, the one under its own storage key (app.Store.STORED_PICTURE); in the settings the Settings
	// page sends, the one in use, which it did not change (app.Settings.useKeptPictures)
	KEPT_PICTURE: '1',
	// What tile.image holds in the tile tree: the tile's picture is stored, under its own key (tilePictureKey), or none
	// could be made. Without a mark none was made yet. (Unlike the settings' pictures, a tile's is never in the tree itself.)
	PictureMark: Object.freeze({ stored: '1', none: '0' }),
	hasPicture: tile => tile.image == QDCommon.PictureMark.stored, // Whether a tile has a stored picture
	// The settings that hold those pictures, by name: { name: settings path }. They can be megabytes, so the Settings page
	// copies and sends them only when needed (settingsPage.Form), and the background page stores each under 'picture_' + its name
	// (app.Store.PICTURES).
	PICTURE_PATHS: Object.freeze({ background: 'backgroundImage', backIcon: 'grid.backIcon', folderIcon: 'grid.folderIcon' }),
	// storage.local as the background page keeps it (background/settings.js, images.js). The dial reads it too, for its
	// first drawing where the background page is out of reach (js/dial.js, dialPage.Stored).
	DATA_VERSION: 5, // Of the stored data and of backups
	// The key of the version of Quick Dial NG that wrote the data: another version's is first read, and brought up to
	// date, by the background page
	WRITTEN_BY: 'writtenBy',
	settingsPictureKey: name => 'picture_' + name, // The key of a picture of the settings, by its name in PICTURE_PATHS
	tilePictureKey: id => 'img_' + id, // The key of a tile's picture, by the tile's bookmark id
	tileCopyKey: id => 'copy_' + id, // Chrome: the key of that picture's copy in the size of its tile (app.TileCopies in chrome/js/background.js)
	// Tile shape (width : height) of a new install, and wherever the setting is missing
	TILE_RATIO_X: 4,
	TILE_RATIO_Y: 3,
	// Limits of the number settings that are not part of a theme (a theme's are the RULES in themes.js):
	// { settings path: { min, max, step } }, each optional. The Settings page gives its fields these limits, and stored
	// settings are brought within them (app.Settings.limitValues), both with withinLimits. A folder's own rows and
	// columns have the limits of the settings' (cleanGridSize).
	NUMBER_LIMITS: {
		'grid.rows': { min: 1, max: 50 },
		'grid.columns': { min: 1, max: 50 },
		'grid.ratioX': { min: 1 },
		'grid.ratioY': { min: 1 },
		'grid.cells.snapshotDelay': { min: 300, max: 10000, step: 100 } // ms; the step is only the field's arrows
	},
	// A full backup file (Settings › Backup): { format, version, settings, node, images, themes }
	BACKUP_FORMAT: 'quickdial-ng',
	// A colour as a colour field gives it: #rrggbb
	HEX_COLOR: /^#[0-9a-f]{6}$/i,
	// An icon set of the icon picker (js/background/iconsets.js lists them, js/iconpicker.js shows them)
	IconSetState: Object.freeze({
		missing: 'missing', // not downloaded
		ready: 'ready', // downloaded, the one iconsets.json names
		old: 'old' // downloaded for an older iconsets.json: usable, and can be updated
	}),

	// Pictures that are uploaded or imported are stored as WebP, longest side at most IMAGE_MAX_SIZE pixels.
	// The page background fills the whole screen, so it may be larger: BACKGROUND_MAX_SIZE.
	IMAGE_MAX_SIZE: 1200,
	BACKGROUND_MAX_SIZE: 2560,
	WEBP_QUALITY: 0.85,

	// ---------- texts and their language ----------
	// The texts follow Firefox's language (browser.i18n) unless the Language setting (settings.language) picks
	// one of LANGUAGES. The background page reads the chosen language's messages.json (app.Language) and keeps
	// { language, messages: { key: text } } in localStorage under LANGUAGE_KEY; every page reads that copy when
	// it starts and again when the settings change (useLanguage), so it draws in the right language at once.

	// The languages of _locales (folder names, quoted as they are), each named in its own language (the Language list in Settings)
	LANGUAGES: Object.freeze({
		'de': 'Deutsch', 'en': 'English', 'es': 'Español', 'fr': 'Français', 'he_IL': 'עברית', 'hr': 'Hrvatski', 'it': 'Italiano',
		'ja': '日本語', 'pl': 'Polski', 'pt_BR': 'Português (Brasil)', 'ru': 'Русский', 'sr': 'Српски', 'uk': 'Українська', 'zh_CN': '简体中文'
	}),
	RTL_LANGUAGE: /^(ar|fa|he|ur|yi)([-_]|$)/, // languages written right to left, by their first subtag
	LANGUAGE_KEY: 'language',
	/** The language chosen in Settings and its texts; '' and null: Firefox's own. Set by useLanguage only.
	 *  @type {{ language: string, messages: Record<string, string> | null }} */
	_chosen: { language: '', messages: null },

	/**
	 * Shows the texts in this language: { language: a LANGUAGES key, messages }, or null for Firefox's own.
	 * Without an argument, the copy the background page keeps in localStorage.
	 * @param {{ language: string, messages: Record<string, string> } | null} [chosen]
	 */
	useLanguage(chosen){
		if(chosen === undefined){
			try { chosen = JSON.parse(localStorage.getItem(QDCommon.LANGUAGE_KEY)); } catch(e){ chosen = null; }
		}
		const valid = !!chosen && Object.hasOwn(QDCommon.LANGUAGES, chosen.language) && !!chosen.messages && typeof chosen.messages == 'object';
		QDCommon._chosen.language = valid ? chosen.language : '';
		QDCommon._chosen.messages = valid ? chosen.messages : null;
	},
	/** The language of the texts as a language tag ('uk', 'pt-BR'): for lang attributes and Intl. Without a language chosen
	 * in Settings, the one of the texts Firefox picked (each messages.json names its own in languageTag), not Firefox's own:
	 * Firefox in Dutch shows the English texts. @returns {string} */
	language(){
		if(QDCommon._chosen.language) return QDCommon._chosen.language.replace('_', '-');
		return browser.i18n.getMessage('languageTag') || browser.i18n.getUILanguage();
	},
	/** The writing direction of the texts: 'rtl' or 'ltr'. Not Firefox's @@bidi_dir, which follows Firefox's language even
	 * where the texts are another one (Firefox in Arabic shows the English texts, left to right). @returns {string} */
	direction(){
		return QDCommon.RTL_LANGUAGE.test(QDCommon.language()) ? 'rtl' : 'ltr';
	},
	/**
	 * A text from the language files (_locales/<language>/messages.json), with $1, $2... filled from the
	 * substitutions. A key that has no text gives the key itself, so a missing text shows up instead of an empty label.
	 * @param {string} key
	 * @param {...(string|number)} substitutions
	 * @returns {string}
	 */
	text(key, ...substitutions){
		const own = QDCommon._chosen.messages && QDCommon._chosen.messages[key];
		if(typeof own == 'string') return own.replace(/\$(\d)/g, (_, n) => substitutions[n - 1] === undefined ? '' : String(substitutions[n - 1]));
		return browser.i18n.getMessage(key, substitutions.map(String)) || key;
	},
	/**
	 * A text with a number in it, in the plural form the language uses for that number: the key followed by
	 * One, Two, Few, Many or Other (the Intl.PluralRules categories). A form a language doesn't have falls back
	 * to Other. $1 is the number. countText('countTiles', 3) -> "3 tiles"
	 * @param {string} key
	 * @param {number} count
	 * @returns {string}
	 */
	countText(key, count){
		const form = new Intl.PluralRules(QDCommon.language()).select(count);
		const formKey = key + form.charAt(0).toUpperCase() + form.slice(1), text = QDCommon.text(formKey, count);
		return text == formKey ? QDCommon.text(key + 'Other', count) : text;
	},

	/**
	 * Height : width of a tile (grid.ratioY / grid.ratioX), in the default shape where a value is missing.
	 * @param {{ ratioX?: number|string, ratioY?: number|string }} grid
	 * @returns {number}
	 */
	tileRatio(grid){
		return (+grid.ratioY || QDCommon.TILE_RATIO_Y) / (+grid.ratioX || QDCommon.TILE_RATIO_X);
	},
	/**
	 * The rows and columns a folder's pages have: its own (set in its Properties), or those of Settings.
	 * @param {GridSize} grid settings.grid
	 * @param {{ grid?: GridSize }} [folder] the folder; none: not known yet
	 * @returns {GridSize}
	 */
	gridSize(grid, folder){
		const { rows, columns } = folder && folder.grid || grid;
		return { rows, columns };
	},
	/**
	 * A folder's own rows and columns, whole and within the limits of the Settings page's, or null when there are none
	 * (messages and backups may hold anything).
	 * @param {any} size
	 * @returns {GridSize|null}
	 */
	cleanGridSize(size){
		const limited = key => {
			const number = QDCommon.toNumber(size && size[key]);
			return number === null ? null : QDCommon.withinLimits(number, QDCommon.NUMBER_LIMITS['grid.' + key]);
		};
		const rows = limited('rows'), columns = limited('columns');
		return rows && columns ? { rows, columns } : null;
	},
	/**
	 * Whether a value is one of QDCommon.TilePicture (stored settings and messages may hold anything).
	 * @param {any} value
	 * @returns {boolean}
	 */
	isTilePicture(value){
		return Object.values(QDCommon.TilePicture).some(kind => kind === value);
	},

	/**
	 * How a picture fills its box. style: an element's style or a CSS rule's style.
	 * Modes (ImageMode): stretched, cover, contain, original size, centred. `inherit` clears the three values, so
	 * the CSS rule underneath applies again (on the dial: the folder picture's mode, or stretched). Other values stretch.
	 * @param {number|string} mode
	 * @param {CSSStyleDeclaration} style
	 */
	applyImageMode(mode, style){
		if(+mode == QDCommon.ImageMode.inherit){
			style.backgroundRepeat = style.backgroundSize = style.backgroundPosition = '';
			return;
		}
		const sizes = ['100% 100%', 'cover', 'contain', 'auto']; // background-size of each ImageMode, in their order
		style.backgroundRepeat = 'no-repeat';
		style.backgroundSize = sizes[+mode] || sizes[0];
		style.backgroundPosition = 'center';
	},

	/**
	 * How a tile's picture fills it by default (no imageMode of its own), in its own shape: an icon (the site's, a letter tile
	 * or one of the icon picker) is shown whole, the user's own picture covers the tile. `inherit` for the others: a screenshot,
	 * made in the tile's shape, is stretched, and the default folder picture has a mode in the settings (grid.folderIconMode).
	 * @param {{ type: number, image?: string|null, imageSource?: number }} tile
	 * @returns {number} one of ImageMode
	 */
	defaultImageMode(tile){
		const { ImageMode, ImageSource } = QDCommon, source = tile.imageSource;
		if(!tile.image || tile.image == QDCommon.PictureMark.none) return ImageMode.inherit;
		if(source == ImageSource.siteIcon || source == ImageSource.letter || source == ImageSource.icon) return ImageMode.contain;
		// A folder has no page to make a screenshot of: its picture is the user's even where no source is stored (set before 0.9.0)
		return source == ImageSource.file || tile.type == QDCommon.TileType.folder ? ImageMode.cover : ImageMode.inherit;
	},

	// Whether an address names its scheme ("https://a.example", "about:config"), unlike "a.example"
	hasScheme(address){ return /^[a-z][a-z0-9+.-]*:/i.test(address); },
	BLOCKED_SCHEMES: /^(javascript|data|vbscript):$/i, // address schemes a tile can't have: scripts and inline data
	// The address a tile can have, from what was typed (New bookmark, Properties, Add to Quick Dial), or null when it is
	// not one. "example.com" and "localhost:8080" (a port, not a scheme) get https://; web addresses need a host; other
	// schemes (about:, file:...) are kept, except scripts and inline data.
	toAddress(text){
		const typed = typeof text == 'string' ? text.trim() : '';
		if(!typed) return null;
		const isHostAndPort = /^(localhost|[^:/]*\.[^:/]*):\d{1,5}(?:[/?#]|$)/i.test(typed);
		const address = QDCommon.hasScheme(typed) && !isHostAndPort ? typed : 'https://' + typed;
		try {
			const parsed = new URL(address); // Firefox refuses "https://a b"; Chromium takes it as host "a%20b", hence the test below
			const isWeb = /^https?:$/.test(parsed.protocol);
			if(isWeb ? /^[^\s%]+$/.test(parsed.hostname) : !QDCommon.BLOCKED_SCHEMES.test(parsed.protocol)) return address;
		} catch(e) {} // Not an address at all ("a b", "https://")
		return null;
	},
	// Whether two addresses are the same once written the browser's way: it keeps a bookmark to "https://Example.com" as "https://example.com/"
	isSameAddress(first, second){
		if(first == second) return true;
		try { return new URL(first).href == new URL(second).href; } catch(e) { return false; }
	},
	// The folder at `path` below `folder` in the tile tree ('' is folder itself, 'Work/Mail/' a folder in a folder), or null
	folderAt(folder, path){
		if(path.length == 0 || path == '/') return folder;
		for(const child of folder.children || [])
			if(child && child.type == QDCommon.TileType.folder && path.startsWith(child.title + '/'))
				return QDCommon.folderAt(child, path.slice(child.title.length + 1));
		return null;
	},
	// A value inside nested objects, by its path ('grid.backIcon'): undefined when a level is missing
	getPath(object, path){ return path.split('.').reduce((level, key) => level == null ? undefined : level[key], object); },
	// Sets it, making the levels that are missing or are no object. A path through __proto__, constructor or prototype
	// sets nothing: it would reach Object.prototype (settings and styles can come from a backup or a theme file).
	setPath(object, path, value){
		const keys = path.split('.'), last = keys.pop();
		if(keys.concat(last).some(key => key == '__proto__' || key == 'constructor' || key == 'prototype')) return;
		keys.reduce((level, key) => level[key] && typeof level[key] == 'object' ? level[key] : (level[key] = {}), object)[last] = value;
	},
	/**
	 * A value as a number: a number, or text that is one (a form field's, or one stored that way); null for anything
	 * else. Stored settings, themes, backups and messages may hold anything.
	 * @param {any} value
	 * @returns {number|null}
	 */
	toNumber(value){
		const number = typeof value == 'string' && value.trim() !== '' ? +value : value;
		return typeof number == 'number' && isFinite(number) ? number : null;
	},
	// A number kept within limits ({ min, max, step }, each optional, as NUMBER_LIMITS or a number field gives them),
	// and whole when there is no step
	withinLimits(value, limits){
		const limited = Math.min(limits.max ?? Infinity, Math.max(limits.min ?? -Infinity, value));
		return limits.step ? limited : Math.round(limited);
	},

	// ----- Colours (#rrggbb), for the theme's accent on the pages (QDUI.setAccent) -----
	// Contrast that text needs on its background (WCAG AA, normal text)
	TEXT_CONTRAST: 4.5,
	// How much of the accent the light pages' soft accent background has (--qd-accent-soft in css/ui.css)
	ACCENT_SOFT_SHARE: .14,
	// How much darker each step of accentInk makes the accent
	ACCENT_INK_STEP: .02,
	// A colour's [red, green, blue], 0-255
	rgbOf(hex){
		const value = parseInt(hex.slice(1), 16);
		return [value >> 16 & 255, value >> 8 & 255, value & 255];
	},
	// A colour's relative luminance, 0 (black) to 1 (white)
	luminance(hex){
		const linear = channel => { channel /= 255; return channel <= .03928 ? channel / 12.92 : Math.pow((channel + .055) / 1.055, 2.4); };
		const [red, green, blue] = QDCommon.rgbOf(hex).map(linear);
		return .2126 * red + .7152 * green + .0722 * blue;
	},
	// The contrast ratio of two colours, 1 to 21
	contrast(hexA, hexB){
		const [lighter, darker] = [QDCommon.luminance(hexA), QDCommon.luminance(hexB)].sort((a, b) => b - a);
		return (lighter + .05) / (darker + .05);
	},
	// Two colours mixed as CSS color-mix(in srgb, a share, b) does
	mix(hexA, share, hexB){
		const [rgbA, rgbB] = [QDCommon.rgbOf(hexA), QDCommon.rgbOf(hexB)];
		return '#' + rgbA.map((channel, i) => Math.round(channel * share + rgbB[i] * (1 - share)).toString(16).padStart(2, '0')).join('');
	},
	// The accent as text on the light pages: the accent itself when it reads on its soft background, or else
	// the first shade of it, step by step towards black, that does (a pale yellow becomes a dark ochre)
	accentInk(accent){
		const soft = QDCommon.mix(accent, QDCommon.ACCENT_SOFT_SHARE, '#ffffff');
		let ink = accent;
		for(let share = 1 - QDCommon.ACCENT_INK_STEP; QDCommon.contrast(ink, soft) < QDCommon.TEXT_CONTRAST && share > 0; share -= QDCommon.ACCENT_INK_STEP){
			ink = QDCommon.mix(accent, share, '#000000');
		}
		return ink;
	},
	/**
	 * Runs task(item) for every item, at most `count` at a time. Resolves once every task has ended; when one fails,
	 * no new one starts, the running ones end, and the promise rejects with the first failure.
	 * @template T
	 * @param {T[]} items
	 * @param {number} count
	 * @param {(item: T) => Promise<unknown>} task
	 * @returns {Promise<void>}
	 */
	async forEachAtOnce(items, count, task){
		let next = 0, failure = null;
		const worker = async () => { // Takes the next item until none is left or one has failed
			while(!failure && next < items.length){
				const item = items[next++];
				try { await task(item); } catch(e){ if(!failure) failure = { error: e }; }
			}
		};
		await Promise.all(Array.from({ length: Math.min(count, items.length) }, worker));
		if(failure) throw failure.error;
	},

	/**
	 * A picture as a CSS background-image value: a data URL or an address becomes url("..."), a url(...) value
	 * is kept as it is. No picture (empty, or '0': none could be made) gives null.
	 * @param {string} [image]
	 * @returns {string|null}
	 */
	toCssUrl(image){
		if(!image || image == QDCommon.PictureMark.none) return null;
		return image.includes('url(') ? image : 'url("' + image + '")';
	},
	/**
	 * The other way: 'url("data:...")' gives 'data:...'. Anything else is returned as it is.
	 * @template T
	 * @param {T} image
	 * @returns {T|string}
	 */
	fromCssUrl(image){
		if(typeof image != 'string') return image;
		const match = image.match(/^\s*url\(\s*["']?(.*?)["']?\s*\)\s*$/);
		return match ? match[1] : image;
	},

	/**
	 * Re-encodes a picture (a data URL) as WebP, making it at most maxSize pixels on its longest side.
	 * Resolves with the original when it can't be read, is already a small enough WebP, or WebP would be larger.
	 * Never rejects.
	 * @param {string} dataUrl
	 * @param {number} [maxSize] none: keep the size
	 * @returns {Promise<string>}
	 */
	toWebp(dataUrl, maxSize){
		return new Promise(resolve => {
			if(typeof dataUrl != 'string' || !dataUrl.startsWith('data:image/')){
				resolve(dataUrl);
				return;
			}
			const img = new Image();
			img.onload = () => {
				let width = img.naturalWidth || 300;
				let height = img.naturalHeight || 150;
				const tooBig = maxSize && Math.max(width, height) > maxSize;
				if(dataUrl.startsWith('data:image/webp') && !tooBig){ // Already WebP: don't re-encode
					resolve(dataUrl);
					return;
				}
				if(tooBig){
					const ratio = maxSize / Math.max(width, height);
					width = Math.round(width * ratio);
					height = Math.round(height * ratio);
				}
				const canvas = document.createElement('canvas');
				canvas.width = width;
				canvas.height = height;
				canvas.getContext('2d').drawImage(img, 0, 0, width, height);
				const webp = canvas.toDataURL('image/webp', QDCommon.WEBP_QUALITY);
				resolve(webp.startsWith('data:image/webp') && webp.length < dataUrl.length ? webp : dataUrl);
			};
			img.onerror = () => resolve(dataUrl);
			img.src = dataUrl;
		});
	}
});
QDCommon.useLanguage(); // the language chosen in Settings, before the page draws anything

// The pages' side of the messages to the background page (js/background/messages.js answers them). Every
// method returns a promise of the answer. The pages call these instead of browser.runtime.sendMessage, so
// a command is spelt out in one place.
/* exported QDClient */
// eslint-disable-next-line no-var -- a global shared by the page's other scripts
var QDClient = (function(){
	const Commands = QDCommon.Commands;
	// async: Chrome throws at once for a message it won't carry (over 64 MB, a huge backup), which is a rejection here too
	/** @param {number} cmd @param {object} [fields] */
	const send = async (cmd, fields) => browser.runtime.sendMessage(Object.assign({ cmd }, fields));
	const noIcons = () => ({ title: null, icons: [], letter: null }); // findSiteIcons when the background page can't answer
	return Object.freeze({
		send,
		/**
		 * Calls handlers[request.cmd] for the messages the background page sends to every page (settingsChanged,
		 * tilesChanged, the tile menu's commands). Answers nothing, so the background page's own answers are left alone.
		 * When the settings change, the texts follow first: the language may be another one.
		 * @param {Record<number, (request: any) => void>} handlers
		 */
		listen(handlers){
			browser.runtime.onMessage.addListener(request => {
				if(request && request.cmd == Commands.settingsChanged) QDCommon.useLanguage();
				const handler = request && handlers[request.cmd];
				if(handler) handler(request);
			});
		},
		getSettings: () => send(Commands.getSettings),
		setSettings: settings => send(Commands.setSettings, { settings }),
		getThemes: () => send(Commands.getThemes).then(list => list || [], () => []),
		setThemes: themes => send(Commands.setThemes, { themes }),
		exportData: () => send(Commands.exportData),
		importData: data => send(Commands.importData, { data }),
		// Tiles: `path` is the folder's path on the dial ("/", "/Work/"), `id` the tile's bookmark id
		getFolder: path => send(Commands.getFolder, { path }),
		getTileById: id => send(Commands.getTileById, { id }),
		// The names of the folders a tile is in, below the dial's own folder ([] on the first page, or when they can't be read)
		getTileFolders: id => send(Commands.getTileFolders, { id }).then(names => names || [], () => []),
		getImages: ids => send(Commands.getImages, { ids }).then(images => images || {}, () => ({})), // { id: data URL }
		updateTile: (id, value) => send(Commands.updateTile, { id, value }), // Answers false when the tile is gone
		// Drag and drop: the tile `id` swaps cells with the one at newIndex. Answers false when the tile or the cell is not there.
		moveTile: (path, id, newIndex) => send(Commands.moveTile, { path, id, newIndex }),
		createBookmark: (path, url, title) => send(Commands.createBookmark, { path, url, title }),
		createFolder: (path, name) => send(Commands.createFolder, { path, name }),
		deleteTile: (path, id) => send(Commands.deleteTile, { path, id }),
		refreshTile: (path, id) => send(Commands.refreshTile, { path, id }),
		// A tile marked as having a stored picture that storage doesn't have: the background page makes it again
		remakeLostPicture: (path, id) => send(Commands.remakeLostPicture, { path, id }),
		// Chrome: copies of these tiles' pictures for the dial, { tile id: the box it fills } (see chrome/js/tilecopies.js)
		makeTileCopies: boxes => send(Commands.makeTileCopies, { boxes }),
		capturePage: (path, id) => send(Commands.capturePage, { path, id }),
		useSiteIcon: (path, id) => send(Commands.useSiteIcon, { path, id }),
		// Every tile whose picture isn't kept or the user's own gets one of this kind (QDCommon.TilePicture); answers the number of tiles
		applyTilePicture: kind => send(Commands.applyTilePicture, { kind }).then(count => count || 0),
		// An icon of the icon picker as a tile picture: { image: data URL, width, height, isVector, background: '#rrggbb' or null }.
		// Answers the picture (a WebP data URL), or null when the icon can't be drawn.
		drawIcon: icon => send(Commands.drawIcon, { icon }).then(picture => picture || null, () => null),
		// The icon picker's sets and whether each is downloaded (see js/background/iconsets.js); [] when they can't be read
		iconSets: () => send(Commands.iconSets).then(sets => sets || [], () => []),
		// A downloaded set, as in its file, or null
		iconSet: name => send(Commands.iconSet, { name }).then(set => set || null, () => null),
		// Downloads a set: answers null when it is kept, else { error: why not (a text), gone: the file isn't there any more }
		downloadIconSet: name => send(Commands.downloadIconSet, { name }).then(
			answer => !answer ? { error: 'no answer', gone: false } : (answer.error ? { error: answer.error, gone: !!answer.gone } : null),
			e => ({ error: String(e && e.message || e), gone: false })),
		removeIconSet: name => send(Commands.removeIconSet, { name }),
		// The icons of a site and a letter tile for it, as tile pictures: { title, icons: [{ picture, width, height, isVector }], letter }
		findSiteIcons: (url, title) => send(Commands.findSiteIcons, { url, title }).then(found => found || noIcons(), noIcons)
	});
})();
