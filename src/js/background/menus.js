// Quick Dial NG — background page: context menus (web pages, the dial page, its tiles and the toolbar button)
app.ContextMenus = {};

app.ContextMenus.addToDialClicked = function(info, tab){
	if(info.menuItemId == 'AddToQuickDial') app.Tiles.createBookmark(app.rootFolder, info.pageUrl, tab.title).then(created => {
		if(created) app.tilesChanged();
	});
};

app.ContextMenus.initMenu = function(){ // (Called from app.init) Creates all menus
	const Commands = app.Messages.Commands;
	const create = props => browser.contextMenus.create(props);
	const text = QDCommon.text;
	// The dial page acts on the tile under the mouse (a tab closed meanwhile: nothing to do)
	const toDial = cmd => (info, tab) => { browser.tabs.sendMessage(tab.id, { cmd }).catch(() => {}); };
	const openSettings = () => { app.openSettings(); };
	const dialPages = ['moz-extension://*' + QDCommon.DIAL_PAGE, 'moz-extension://*' + QDCommon.DIAL_PAGE + '?*'];
	// A tile's address tells what the tile is: the items that can do nothing for a folder show on web pages only
	const webPages = ['http://*/*', 'https://*/*'];
	const folders = ['moz-extension://*' + QDCommon.DIAL_PAGE + '?*&path=*']; // as dialGrid.folderAddress (js/grid.js) writes them
	const newItems = parentId => {
		create({ parentId, title: text('dialogNewBookmarkTitle'), onclick: toDial(Commands.menuCreateBookmark) });
		create({ parentId, title: text('dialogNewFolderTitle'), onclick: toDial(Commands.menuCreateFolder) });
	};

	// Web pages: add the page to the dial
	if(app.settings.menuShowAdd){
		create({
			id: 'AddToQuickDial',
			title: text('menuAddToQuickDial'),
			contexts: ['all'],
			documentUrlPatterns: ['http://*/*', 'https://*/*', 'file://*/*', 'ftp://*/*'],
			onclick: (info, tab) => app.ContextMenus.addToDialClicked(info, tab)
		});
	}
	// The dial page's background
	create({ id: 'pagemenu', title: text('extensionName'), documentUrlPatterns: dialPages, contexts: ['page'] });
	newItems('pagemenu');
	create({ parentId: 'pagemenu', type: 'separator' });
	create({ parentId: 'pagemenu', title: text('menuSettings'), onclick: openSettings });
	create({ parentId: 'pagemenu', title: text('menuImportQuickDial'), onclick: () => { app.openSettings('backup'); } });
	// A tile on the dial. Its sections: new tiles, the tile's picture, the tile itself, Settings
	create({ id: 'itemmenu', title: text('extensionName'), documentUrlPatterns: dialPages, contexts: ['link'] });
	newItems('itemmenu');
	create({ parentId: 'itemmenu', type: 'separator', targetUrlPatterns: [...webPages, ...folders] });
	create({ parentId: 'itemmenu', title: text('menuRefreshItem'), targetUrlPatterns: webPages, onclick: toDial(Commands.menuRefreshTile) });
	create({ parentId: 'itemmenu', title: text('menuCapturePage'), targetUrlPatterns: [...webPages, ...folders], onclick: toDial(Commands.menuCapturePage) });
	create({ parentId: 'itemmenu', title: text('menuUseSiteIcon'), targetUrlPatterns: webPages, onclick: toDial(Commands.menuUseSiteIcon) });
	create({ parentId: 'itemmenu', type: 'separator' });
	create({ parentId: 'itemmenu', title: text('menuProperties'), onclick: toDial(Commands.menuEditProperties) });
	create({ parentId: 'itemmenu', title: text('menuDeleteItem'), onclick: toDial(Commands.menuDeleteTile) });
	create({ parentId: 'itemmenu', type: 'separator' });
	create({ parentId: 'itemmenu', title: text('menuSettings'), onclick: openSettings });
	// Right-click menu of the toolbar button: both places, whatever a click on it opens
	create({ id: 'toolbarOpenDial', title: text('menuOpenDial'), contexts: ['browser_action'], onclick: () => { browser.tabs.create({ url: QDCommon.DIAL_PAGE }); } });
	create({ id: 'toolbarSettings', title: text('menuSettings'), contexts: ['browser_action'], onclick: openSettings });
};

app.ContextMenus.updateMenu = function(){ // Settings changed (e.g. menuShowAdd): build the menus again
	browser.contextMenus.removeAll();
	app.ContextMenus.initMenu();
};
