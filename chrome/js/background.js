// Quick Dial NG for Chrome — the service worker's last script before main.js: what works differently in Chrome, as
// app.Platform, in place of Firefox's src/js/background/platform.js (the same members: see there). The worker has no
// page of its own: what needs one (pictures, web pages, localStorage) runs in the offscreen document
// (html/offscreen.html, js/offscreen.js).
app.Platform = {};

// ---------- the offscreen document ----------
app.Offscreen = {};
app.Offscreen.PAGE = 'html/offscreen.html';
app.Offscreen._opening = null; // promise of the document being opened
app.Offscreen._open = async function(){
	if(await browser.offscreen.hasDocument()) return;
	await browser.offscreen.createDocument({ url: app.Offscreen.PAGE, reasons: ['DOM_PARSER', 'BLOBS', 'LOCAL_STORAGE'],
		justification: 'Draws the tile pictures, reads the icons a web page names, and keeps the chosen language for the pages' });
};
app.Offscreen._send = async function(request){
	if(!app.Offscreen._opening) app.Offscreen._opening = app.Offscreen._open().finally(() => { app.Offscreen._opening = null; });
	await app.Offscreen._opening;
	return browser.runtime.sendMessage(request);
};
/** Has the offscreen document do one of its works (its name in app.WORK there) and resolves with the answer.
 * The document closes itself when it has nothing to do: a request that comes just then opens it again.
 * @param {string} name @param {...any} args @returns {Promise<any>} */
app.Offscreen.run = async function(name, ...args){
	const { ratioX, ratioY } = app.settings.grid; // All it needs of the settings (Images.pictureSize)
	const request = { offscreen: name, args, grid: { ratioX, ratioY } };
	const answer = await app.Offscreen._send(request).catch(() => null) || await app.Offscreen._send(request);
	if(!answer) throw new Error('The offscreen document did not answer: ' + name);
	if(answer.error) throw new Error(answer.error);
	return answer.value;
};
// The shared functions that need a page, by the names the offscreen document knows them under (app.WORK in js/offscreen.js)
app.Platform.findSiteIcons = (url, onlyBest) => app.Offscreen.run('findSiteIcons', url, onlyBest);
app.Platform.letterPicture = (url, title) => app.Offscreen.run('letterPicture', url, title);
app.Platform.drawIcon = icon => app.Offscreen.run('drawIcon', icon);
app.Platform.cutScreenshot = ({ url, title }, image) => app.Offscreen.run('cutScreenshot', { url, title }, image);
app.Platform.toWebp = (dataUrl, maxSize) => app.Offscreen.run('toWebp', dataUrl, maxSize);
// What the pages read from localStorage. The copy of what was written last (storage.local, 'forPages.' + key) saves
// opening the offscreen document each time the worker starts.
app.Platform.keepForPages = async function(key, value){
	const copyKey = 'forPages.' + key;
	try {
		const copy = (await browser.storage.local.get(copyKey))[copyKey];
		if((copy ?? null) === value) return;
		await app.Offscreen.run('keepForPages', key, value);
		await browser.storage.local.set({ [copyKey]: value });
	} catch(e){
		console.error('Quick Dial NG: ' + key + ' could not be kept for the pages', e);
	}
};

// ---------- the browser ----------
// A page's messages wait until the worker is ready (js/api.js), however often it starts: there is no page to tell
app.Platform.ANNOUNCES_START = false;
// Hebrew is he_IL in Firefox and in the settings; Chrome knows only he (release/build-chrome.js renames the folder)
app.Platform.languageFolder = language => language == 'he_IL' ? 'he' : language;
// Chrome can't draw a downloaded page (Firefox's drawWindow): a screenshot only comes from Capture page. New tiles get
// the site's icon, whatever a backup from Firefox says, and Refresh leaves a captured picture as it is.
app.Platform.DRAWS_PAGES = false;
app.Settings.MIGRATIONS.push(settings => {
	const grid = settings && settings.grid, { siteIcon } = QDCommon.TilePicture;
	if(!grid || grid.newTilePicture == siteIcon) return false;
	grid.newTilePicture = siteIcon;
	return true;
});

// ---------- the top bookmarks folders ----------
// Chrome's top folders by the names a path can start with. It has no Bookmarks Menu: "Other bookmarks" takes its place,
// for a folder named alone and for a backup made in Firefox. Bookmarks kept in the Google account and those only on this
// device have top folders of their own, so there can be two of a kind.
(function(){
	const TOP_FOLDERS = { toolbar: 'bookmarks-bar', other: 'other', mobile: 'mobile', menu: 'other' }; // { name: folderType }
	app.Platform.TOP_FOLDER_NAMES = Object.keys(TOP_FOLDERS);
	app.Platform.BOOKMARKS_ROOT = '0';
	app.Platform.topFolderId = async function(name, rest = ''){
		const tops = await browser.bookmarks.getChildren(app.Platform.BOOKMARKS_ROOT), fixed = name.toLowerCase();
		const type = Object.hasOwn(TOP_FOLDERS, fixed) ? TOP_FOLDERS[fixed] : null;
		const found = tops.filter(folder => type ? folder.folderType == type : folder.title == name);
		for(const folder of found){ // The one that has the next folder of the path
			const children = rest ? await browser.bookmarks.getChildren(folder.id) : [];
			if(children.some(child => child.type == 'folder' && (rest + '/').startsWith(child.title + '/'))) return folder.id;
		}
		const top = found.find(folder => folder.syncing) || found[0]; // Neither has it: the one the account keeps
		return top ? top.id : null;
	};
	app.Platform.topFolderName = async function(name){
		const tops = await browser.bookmarks.getChildren(app.Platform.BOOKMARKS_ROOT);
		const top = tops.find(folder => folder.title == name);
		return top ? Object.keys(TOP_FOLDERS).find(key => TOP_FOLDERS[key] == top.folderType) : undefined;
	};
})();
