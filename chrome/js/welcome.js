// Quick Dial NG for Chrome — the dial page: a welcome in place of an empty dial. It goes with the first tile.
(function(){
	const BACKUP_SECTION = '/html/settings.html?tab=backup';
	let panel = null, isWanted = false;

	function element(tagName, className, ...content){
		const created = document.createElement(tagName);
		created.className = className;
		created.append(...content);
		return created;
	}
	function button(className, textKey, onClick){
		const created = element('button', className, QDCommon.text(textKey));
		created.type = 'button';
		created.addEventListener('click', onClick);
		return created;
	}
	function createPanel(){
		const actions = element('div', 'qd-dialog-actions',
			button('qd-btn', 'backupImport', () => { browser.tabs.create({ url: BACKUP_SECTION }); }),
			button('qd-btn is-primary', 'dialogNewBookmarkTitle', () => { dialPage.createBookmark(); }));
		const startHint = element('div', 'qd-dialog-message', QDCommon.text('chromeStartHint'), QDStartPages.buttons());
		startHint.style.cssText = 'margin: 16px 0 0; padding-top: 14px; border-top: 1px solid var(--qd-border-soft);';
		const created = element('section', 'qd qd-dialog', element('h2', 'qd-title', QDCommon.text('chromeWelcome')),
			element('p', 'qd-dialog-message', QDCommon.text('chromeWelcomeText')), actions, startHint);
		created.style.cssText = 'position: fixed; inset: 0; margin: auto; height: fit-content; box-sizing: border-box; z-index: 2;';
		return created;
	}
	// The dial's own folder, once it is there (it has an id), with nothing in it. An empty folder on the dial stays empty.
	function update(){
		isWanted = dialPage.path == '/' && !!dialPage.folder.id && !dialPage.folder.children.some(child => child && child.id);
		if(!isWanted && panel){
			panel.remove();
			panel = null;
		}
		if(isWanted && !panel) dialPage.loadUI().then(() => { // Its styles come with the dialogs'
			if(isWanted && !panel) document.body.append(panel = createPanel());
		});
	}
	document.addEventListener('DOMContentLoaded', () => { // Before the page's own, which draws
		const draw = dialPage.draw;
		dialPage.draw = () => { draw(); update(); };
	});
})();
