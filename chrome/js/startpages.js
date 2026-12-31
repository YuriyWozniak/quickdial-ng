// Quick Dial NG for Chrome — the buttons that open Chrome's settings for its start and its Home button. Chrome lets no
// extension change either to the new tab page: the user chooses it there.
/* exported QDStartPages */
// eslint-disable-next-line no-var -- a window property: js/welcome.js looks for it
var QDStartPages = {
	PAGES: { chromeStartup: 'chrome://settings/onStartup', chromeHomeButton: 'chrome://settings/appearance' }, // text key -> page
	/** @returns {(string|HTMLElement)[]} the text that says what to choose there, and the buttons */
	note: () => [QDCommon.text('chromeStartHint'), QDStartPages.buttons()],
	/** @returns {HTMLElement} a row with a button for each page, named as Chrome names the setting */
	buttons(){
		const row = document.createElement('span');
		row.style.cssText = 'display: flex; flex-wrap: wrap; gap: var(--qd-gap-sm); margin-top: var(--qd-gap-sm);';
		for(const [key, url] of Object.entries(QDStartPages.PAGES)){
			const button = document.createElement('button');
			button.type = 'button';
			button.className = 'qd-btn is-small';
			button.textContent = QDCommon.text(key);
			button.addEventListener('click', () => { browser.tabs.create({ url }); });
			row.append(button);
		}
		return row;
	}
};
