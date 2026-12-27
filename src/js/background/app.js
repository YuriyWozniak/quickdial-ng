// Quick Dial NG — background page.
// The scripts in this folder share the global `app` and are loaded in the order listed in
// manifest.json: app.js first, then one file per part of `app`, and main.js last, which starts it.
//   messages.js      messages from the dial, Settings and Properties pages
//   settings.js      stored settings (and their upgrades from older versions) and the user's themes
//   language.js      the language of the texts: Firefox's, or the one chosen in Settings
//   images.js        tile pictures, one storage key each
//   backup.js        export and import
//   menus.js         context menus
//   bookmarks.js     the Quick Dial bookmarks folder and its events
//   download.js      downloads from the sites on the dial (time and size limits), pages read as text
//   siteinfos.js     page title and picture of a site (Refresh, Capture page)
//   siteicons.js     a site's own icons, and letter tiles
//   iconsets.js      the icon sets of the icon picker
//   gridnodes.js     the tree of tiles, kept in sync with the bookmarks
//   tilepictures.js  how a tile gets its title and picture: Refresh, Capture page, Use site icon, Apply to tiles

/* exported app */
// eslint-disable-next-line no-var -- a window property: shared by the background scripts; the dial page and the tests read it too
var app = {};
app.SYNC_DELAY = 500; // ms after start before the tiles are checked against the bookmarks: the first dial is drawn first
// Resolves once settings and nodes are loaded: a dial page opened before that waits on it. From then on isReady is
// set, and a dial page draws at once.
app.isReady = false;
app.ready = new Promise(resolve => { app._setReady = resolve; }).then(() => { app.isReady = true; });

// What the pages read before they can ask for anything (the dial's colour, the texts of the chosen language): kept in
// localStorage under `key`; null removes it. Resolves once the pages can read it.
app.keepForPages = function(key, value){
	try {
		if(value === null) localStorage.removeItem(key);
		else if(localStorage.getItem(key) !== value) localStorage.setItem(key, value);
	} catch(e){}
	return Promise.resolve();
};
// The settings and the tile tree in use (app.settings, app.node) are assigned here alone. Without `node` the tree stays.
app.use = function(settings, node = app.node){
	app.settings = settings;
	app.node = node;
};
// What follows other settings in use (from the Settings page, from a backup): the texts of their language, then the
// pages and the menus are told. isNewTree: the tile tree is another one too (a backup, another bookmarks folder), and
// is checked against the bookmarks first. Resolves once the pages are told of the tiles.
app.settingsReplaced = async function(isNewTree){
	await app.Language.apply();
	app.settingsChanged();
	app.ContextMenus.updateMenu();
	if(isNewTree) await app.GridNodes.sync(app.node, app.settings.grid.root);
	app.tilesChanged();
};
// What the pages are told: the tiles, or the settings, are no longer what they show. Only these two send it, so the
// parts that change something (bookmarks, menus, a backup) need not know app.Messages.
app.tilesChanged = function(){ app.Messages.broadcast(QDCommon.Commands.tilesChanged); };
app.settingsChanged = function(){ app.Messages.broadcast(QDCommon.Commands.settingsChanged); };
// Pages that were open before the background page (a browser start with tabs restored) ask again now
app.announceStart = function(cmd){ app.Messages.broadcast(cmd); };

app.init = function(){
	app.Settings.init().then(() => app.Language.apply()).then(() => {
		app.Settings.rememberBackground();
		app._setReady();
		app.Messages.init();
		app.announceStart(app.Messages.Commands.settingsChanged);
		browser.browserAction.onClicked.addListener(tab => {
			switch(app.settings.toolbarAction){
				case 'settings': app.openSettings(); break;
				case 'current': browser.tabs.update(tab.id, { url: QDCommon.DIAL_PAGE }); break;
				default: browser.tabs.create({});
			}
		});
		app.announceStart(app.Messages.Commands.tilesChanged);
		app.ContextMenus.initMenu();
		setTimeout(() => {
			const isFirstStart = !app.node.id; // A dial open already shows no folder yet: it is told once there is one
			app.GridNodes.sync(app.node, app.settings.grid.root).then(() => {
				app.Bookmarks.initListener();
				if(isFirstStart) app.tilesChanged();
			});
		}, app.SYNC_DELAY);
		// The start page is Firefox's home page, set to dial.html by chrome_settings_overrides in manifest.json
	});
};

// Opens Settings in its own tab, or brings the tab forward when it is already open.
// section: optional 'page', 'grid', 'tiles', 'themes' or 'backup'.
app.openSettings = function(section){
	section = typeof section == 'string' && /^[a-z]+$/.test(section) ? section : '';
	const page = browser.runtime.getURL('html/settings.html');
	return browser.tabs.query({}).then(tabs => {
		const open = tabs.find(t => t.url && t.url.split(/[?#]/)[0] == page);
		if(!open) return browser.tabs.create({ url: page + (section ? '?tab=' + section : '') });
		if(section) browser.tabs.sendMessage(open.id, { cmd: app.Messages.Commands.showSettingsSection, tab: section }).catch(() => {});
		if(browser.windows) browser.windows.update(open.windowId, { focused: true }).catch(() => {}); // no windows API on Android
		return browser.tabs.update(open.id, { active: true });
	});
};
