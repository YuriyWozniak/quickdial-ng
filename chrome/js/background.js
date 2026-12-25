// Quick Dial NG for Chrome — the service worker's last script before main.js: the parts of `app` that work differently
// in Chrome. The worker has no page of its own: what needs one (pictures, web pages, localStorage) runs in the offscreen
// document (html/offscreen.html, js/offscreen.js).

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
/** Runs a function of `app` (its name: 'SiteIcons.find') in the offscreen document and resolves with its answer.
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
app.SiteIcons.find = (url, onlyBest) => app.Offscreen.run('SiteIcons.find', url, onlyBest);
app.SiteIcons.letter = (url, title) => app.Offscreen.run('SiteIcons.letter', url, title);
app.SiteIcons.drawIcon = icon => app.Offscreen.run('SiteIcons.drawIcon', icon);
app.SiteInfos._fromScreenshot = ({ url, title }, image) => app.Offscreen.run('SiteInfos._fromScreenshot', { url, title }, image);
app.Images.toWebp = (dataUrl, maxSize) => app.Offscreen.run('Images.toWebp', dataUrl, maxSize);

// ---------- start ----------
// What the pages read from localStorage. The copy of what was written last (storage.local, 'forPages.' + key) saves
// opening the offscreen document each time the worker starts.
app.keepForPages = async function(key, value){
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
// A page's messages wait until the worker is ready (js/api.js), however often it starts: there is no page to tell
app.announceStart = function(){};
// Hebrew is he_IL in Firefox and in the settings; Chrome knows only he (release/build-chrome.js renames the folder)
app.Language.folder = language => language == 'he_IL' ? 'he' : language;

// ---------- bookmarks ----------
// Chrome's top folders by the names a path can start with. It has no Bookmarks Menu: "Other bookmarks" takes its place,
// for a folder named alone and for a backup made in Firefox. Bookmarks kept in the Google account and those only on this
// device have top folders of their own, so there can be two of a kind.
app.Bookmarks.ROOT_ID = '0';
app.Bookmarks.TOP_FOLDERS = { toolbar: 'bookmarks-bar', other: 'other', mobile: 'mobile', menu: 'other' }; // name -> folderType
app.Bookmarks._topFolderId = async function(name, rest = ''){
	const tops = await browser.bookmarks.getChildren(app.Bookmarks.ROOT_ID), fixed = name.toLowerCase();
	const type = Object.hasOwn(app.Bookmarks.TOP_FOLDERS, fixed) ? app.Bookmarks.TOP_FOLDERS[fixed] : null;
	const found = tops.filter(folder => type ? folder.folderType == type : folder.title == name);
	for(const folder of found){ // The one that has the next folder of the path
		const children = rest ? await browser.bookmarks.getChildren(folder.id) : [];
		if(children.some(child => child.type == 'folder' && (rest + '/').startsWith(child.title + '/'))) return folder.id;
	}
	const top = found.find(folder => folder.syncing) || found[0]; // Neither has it: the one the account keeps
	return top ? top.id : null;
};
app.Bookmarks.portablePath = async function(rootPath){
	if(typeof rootPath != 'string' || !rootPath.startsWith('/')) return rootPath;
	const name = rootPath.slice(1).split('/')[0], TopFolders = app.Bookmarks.TOP_FOLDERS;
	const tops = await browser.bookmarks.getChildren(app.Bookmarks.ROOT_ID).catch(() => []);
	const top = tops.find(folder => folder.title == name);
	const fixed = top && Object.keys(TopFolders).find(key => TopFolders[key] == top.folderType);
	return fixed ? '/' + fixed + rootPath.slice(name.length + 1) : rootPath;
};

// ---------- tile pictures ----------
// Chrome can't draw a downloaded page (Firefox's drawWindow): a screenshot only comes from Capture page. New tiles get the
// site's icon, whatever a backup from Firefox says, and Refresh leaves a captured picture as it is.
app.TilePictures.newTileKind = () => QDCommon.TilePicture.siteIcon;
app.Settings.MIGRATIONS.push(settings => {
	const grid = settings && settings.grid, { siteIcon } = QDCommon.TilePicture;
	if(!grid || grid.newTilePicture == siteIcon) return false;
	grid.newTilePicture = siteIcon;
	return true;
});
app.TilePictures._screenshot = function(gridNode){
	const hasPicture = gridNode.image == '1';
	if(!hasPicture) gridNode.imageSource = QDCommon.ImageSource.siteIcon;
	return app.TilePictures._refreshFromSite(gridNode, !hasPicture);
};
