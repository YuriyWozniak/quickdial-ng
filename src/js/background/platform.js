// Quick Dial NG — background page: what Firefox and Chrome do differently, each under one name of app.Platform. The
// shared scripts call these and never ask which browser this is. This file is Firefox's; Chrome's service worker loads
// chrome/js/background.js in its place, with the same members (test/unit/chrome-build.test.js compares them). What
// takes time answers a promise in both.
app.Platform = {};

// ----- Work that needs a page: a canvas, an image, a parser -----
// The background page is one. Chrome's worker has none, and has the same functions run in its offscreen document.
app.Platform.findSiteIcons = async (url, onlyBest) => app.SiteIcons.find(url, onlyBest);
app.Platform.letterPicture = async (url, title) => app.SiteIcons.letter(url, title);
app.Platform.drawIcon = async icon => app.SiteIcons.drawIcon(icon);
app.Platform.cutScreenshot = async (tab, image) => app.SiteInfos.fromScreenshot(tab, image);
app.Platform.toWebp = async (dataUrl, maxSize) => app.Images.toWebp(dataUrl, maxSize);
// What the pages read before they can ask for anything (the dial's colour, the texts of the chosen language): kept in
// localStorage under `key`; null removes it. Resolves once the pages can read it.
app.Platform.keepForPages = async function(key, value){
	try {
		if(value === null) localStorage.removeItem(key);
		else if(localStorage.getItem(key) !== value) localStorage.setItem(key, value);
	} catch(e){}
};

// ----- The browser -----
// Refresh can draw a downloaded page in a frame (drawWindow, Firefox's own). Where it can't, a screenshot only comes
// from Capture page, and new tiles get the site's icon.
app.Platform.DRAWS_PAGES = true;
// Pages can be open before the background page (a browser start with tabs restored): they are told to ask again once
// it has loaded. Chrome holds a page's messages until its worker is ready instead (chrome/js/api.js).
app.Platform.ANNOUNCES_START = true;
// Chrome's dial shows copies of the pictures in the size of its tiles, as decoding full ones delays its first drawing.
// Firefox has the full ones in its first drawing: it makes no copies, and has none to forget when a picture changes.
app.Platform.makeTileCopies = async () => false;
app.Platform.forgetTileCopies = async () => {};
app.Platform.languageFolder = language => language; // A language's folder in _locales (Chrome's name for one differs)

// ----- The top bookmarks folders -----
// Firefox gives its top folders titles in its own language ("Bookmarks Toolbar", "Lesezeichen-Symbolleiste"). A path that
// starts with "/" names them by these fixed names, so it holds in every language (a backup too); the title Firefox
// shows works as well.
(function(){
	const TOP_FOLDERS = { menu: 'menu________', toolbar: 'toolbar_____', other: 'unfiled_____', mobile: 'mobile______' }; // { name: bookmark id }
	app.Platform.TOP_FOLDER_NAMES = Object.keys(TOP_FOLDERS);
	app.Platform.BOOKMARKS_ROOT = 'root________'; // The id of the folder that holds the top folders
	// The id of the top folder a path names, by its fixed name or its title, or null. rest: the path below it (for a
	// browser with more than one top folder of a kind)
	app.Platform.topFolderId = async function(name, rest){
		const fixed = name.toLowerCase();
		if(Object.hasOwn(TOP_FOLDERS, fixed)) return TOP_FOLDERS[fixed];
		const top = (await browser.bookmarks.getChildren(app.Platform.BOOKMARKS_ROOT)).find(folder => folder.title == name);
		return top ? top.id : null;
	};
	// The fixed name of the top folder with that name or title, or undefined
	app.Platform.topFolderName = async function(name){
		const id = await app.Platform.topFolderId(name);
		return Object.keys(TOP_FOLDERS).find(key => TOP_FOLDERS[key] == id);
	};
})();
