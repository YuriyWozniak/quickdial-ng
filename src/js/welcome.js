/* exported QDWelcome */
// The welcome in place of an empty dial: the logo, the ways to begin and a few tips. js/dial.js loads it with its styles
// (css/welcome.css) when there is an empty dial to show it on, after js/ui.js, and decides when it shows.
// eslint-disable-next-line no-var -- a window property: the dial, which loads it on demand, uses it
var QDWelcome = (function(){
	'use strict';
	const BACKUP_SECTION = '/html/settings.html?tab=backup', LOGO = '/img/logo.svg';
	const SVG = 'http://www.w3.org/2000/svg';
	const CLOSE_ICON = 'M4 4l8 8M12 4l-8 8';
	// The tips: their text, the menu item it names ($1), and an icon (lines in a box of 16 x 16)
	const TIPS = [
		{ textKey: 'welcomeTipMenu', itemKey: 'extensionName', // a mouse
			icon: 'M8 1.8A4.2 4.2 0 0 1 12.2 6v4a4.2 4.2 0 0 1-8.4 0V6A4.2 4.2 0 0 1 8 1.8zM8 1.8v5M3.8 6.8h8.4' },
		{ textKey: 'welcomeTipAddPage', itemKey: 'menuAddToQuickDial', isShown: settings => settings.menuShowAdd, // a plus in a circle
			icon: 'M14 8A6 6 0 0 1 2 8a6 6 0 0 1 12 0zM8 5.2v5.6M5.2 8h5.6' },
		{ textKey: 'welcomeTipMove', // arrows in four directions
			icon: 'M8 2v12M2 8h12M6 4l2-2 2 2M6 12l2 2 2-2M4 6 2 8l2 2M12 6l2 2-2 2' },
		{ textKey: 'welcomeTipLook', itemKey: 'menuSettings', // a drop of paint
			icon: 'M8 2s4.4 4.4 4.4 7.6a4.4 4.4 0 0 1-8.8 0C3.6 6.4 8 2 8 2z' }
	];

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
	// How the dial comes to open at the browser's start. In Chrome the user has to choose it: its own script
	// (chrome/js/startpages.js) has the text and the buttons for that.
	function startNote(){
		return window.QDStartPages ? window.QDStartPages.note() : [QDCommon.text('settingsStartPageHint')];
	}
	/**
	 * @param {{ menuShowAdd: boolean }} settings the dial's settings
	 * @param {{ createBookmark: function(): void, close: function(): void }} actions what New bookmark and the close button do
	 * @returns {HTMLElement} the welcome, to put in the page
	 */
	function create(settings, actions){
		const text = QDCommon.text, logo = element('img', 'qd-welcome-logo');
		logo.src = LOGO;
		logo.alt = '';
		const close = button('qd-icon-btn qd-welcome-close', icon(CLOSE_ICON), actions.close);
		close.title = text('buttonClose');
		close.setAttribute('aria-label', close.title);
		const buttons = element('div', 'qd-welcome-actions',
			button('qd-btn is-primary', text('dialogNewBookmarkTitle'), actions.createBookmark),
			button('qd-btn', text('backupImport'), () => { browser.tabs.create({ url: BACKUP_SECTION }); }));
		const head = element('div', 'qd-welcome-head', logo, element('div', '',
			element('h1', 'qd-title', text('welcomeTitle')), element('div', 'qd-welcome-text', text('welcomeText')), buttons));
		const tips = element('ul', 'qd-welcome-tips', ...TIPS.filter(tip => !tip.isShown || tip.isShown(settings)).map(createTip));
		const panel = element('section', 'qd qd-welcome', head, tips, element('div', 'qd-welcome-start', ...startNote()), close);
		panel.lang = QDCommon.language();
		panel.dir = QDCommon.direction();
		return panel;
	}

	return { create };
})();
