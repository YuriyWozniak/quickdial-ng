// Quick Dial NG for Chrome — the dial page: a welcome in place of an empty dial, with a few tips. It goes with the first
// tile. Its close button clears the page for the right-click menu, on this page only: the next empty dial has it again.
(function(){
	const BACKUP_SECTION = '/html/settings.html?tab=backup', STYLES = '/css/welcome.css';
	const LOGO = '/img/logo.svg'; // release/amo-icon.svg, put there by release/build-chrome.js
	const SVG = 'http://www.w3.org/2000/svg';
	const CLOSE_ICON = 'M4 4l8 8M12 4l-8 8';
	// The tips: their text, the menu item it names ($1), and an icon (lines in a box of 16 x 16)
	const TIPS = [
		{ textKey: 'chromeTipMenu', itemKey: 'extensionName', // a mouse
			icon: 'M8 1.8A4.2 4.2 0 0 1 12.2 6v4a4.2 4.2 0 0 1-8.4 0V6A4.2 4.2 0 0 1 8 1.8zM8 1.8v5M3.8 6.8h8.4' },
		{ textKey: 'chromeTipAddPage', itemKey: 'menuAddToQuickDial', isShown: settings => settings.menuShowAdd, // a plus in a circle
			icon: 'M14 8A6 6 0 0 1 2 8a6 6 0 0 1 12 0zM8 5.2v5.6M5.2 8h5.6' },
		{ textKey: 'chromeTipMove', // arrows in four directions
			icon: 'M8 2v12M2 8h12M6 4l2-2 2 2M6 12l2 2 2-2M4 6 2 8l2 2M12 6l2 2-2 2' },
		{ textKey: 'chromeTipLook', itemKey: 'menuSettings', // a drop of paint
			icon: 'M8 2s4.4 4.4 4.4 7.6a4.4 4.4 0 0 1-8.8 0C3.6 6.4 8 2 8 2z' }
	];
	let panel = null, isWanted = false, isClosed = false, stylesReady = null;

	function element(tagName, className, ...content){
		const created = document.createElement(tagName);
		created.className = className;
		created.append(...content);
		return created;
	}
	function icon(lines){
		const svg = document.createElementNS(SVG, 'svg'), path = document.createElementNS(SVG, 'path');
		svg.setAttribute('viewBox', '0 0 16 16');
		svg.setAttribute('aria-hidden', 'true');
		path.setAttribute('d', lines);
		svg.append(path);
		return svg;
	}
	function button(className, content, onClick){
		const created = element('button', className, content);
		created.type = 'button';
		created.addEventListener('click', onClick);
		return created;
	}
	function createTip(tip){
		const text = element('div', '');
		QDUI.setRichText(text, QDCommon.text(tip.textKey, ...tip.itemKey ? [QDCommon.text(tip.itemKey)] : []));
		return element('li', 'qd-welcome-tip', element('span', 'qd-welcome-icon', icon(tip.icon)), text);
	}
	function createPanel(){
		const text = QDCommon.text, logo = element('img', 'qd-welcome-logo');
		logo.src = LOGO;
		logo.alt = '';
		const close = button('qd-icon-btn qd-welcome-close', icon(CLOSE_ICON), () => { isClosed = true; update(); });
		close.title = text('buttonClose');
		close.setAttribute('aria-label', close.title);
		const actions = element('div', 'qd-welcome-actions',
			button('qd-btn is-primary', text('dialogNewBookmarkTitle'), () => { dialPage.createBookmark(); }),
			button('qd-btn', text('backupImport'), () => { browser.tabs.create({ url: BACKUP_SECTION }); }));
		const head = element('div', 'qd-welcome-head', logo, element('div', '',
			element('h1', 'qd-title', text('chromeWelcome')), element('div', 'qd-welcome-text', text('chromeWelcomeText')), actions));
		const tips = element('ul', 'qd-welcome-tips', ...TIPS.filter(tip => !tip.isShown || tip.isShown(dialPage.settings)).map(createTip));
		const created = element('section', 'qd qd-welcome', head, tips,
			element('div', 'qd-welcome-start', text('chromeStartHint'), QDStartPages.buttons()), close);
		created.lang = QDCommon.language();
		created.dir = QDCommon.direction();
		return created;
	}
	function loadStyles(){
		if(!stylesReady) stylesReady = new Promise(resolve => {
			const link = document.createElement('link');
			link.rel = 'stylesheet';
			link.href = STYLES;
			link.onload = link.onerror = resolve;
			document.head.append(link);
		});
		return stylesReady;
	}
	// The dial's own folder, once it is there (it has an id), with nothing in it. An empty folder on the dial stays empty.
	function update(){
		isWanted = !isClosed && dialPage.path == '/' && !!dialPage.folder.id && !dialPage.folder.children.some(child => child && child.id);
		if(!isWanted && panel){
			panel.remove();
			panel = null;
		}
		if(isWanted && !panel) dialPage.loadUI().then(loadStyles).then(() => { // The dialogs' styles first: these build on them
			if(isWanted && !panel) document.body.append(panel = createPanel());
		});
	}
	document.addEventListener('DOMContentLoaded', () => { // Before the page's own, which draws
		const draw = dialPage.draw;
		dialPage.draw = () => { draw(); update(); };
	});
})();
