// The welcome in place of an empty dial (js/welcome.js, dialPage.Welcome in js/dial.js): when it shows and when it goes,
// its buttons, and what it says in the settings' language.
//
// Starts from: an empty profile, not even a Quick Dial folder (the background page makes one). The steps build on each
// other: tiles are added and deleted as bookmarks, and the dial is opened again where its next opening matters.
// In Chrome its last part differs: see chrome/smoke.js.
'use strict';

const WELCOME = '.qd-welcome';
const isShown = testPage => testPage.inDial(selector => !!document.querySelector(selector), WELCOME);
const waitForWelcome = testPage => testPage.waitFor('the welcome', selector => !!frameWindow('dial').document.querySelector(selector), WELCOME);
const waitForNoWelcome = testPage => testPage.waitFor('the welcome to go', selector => !frameWindow('dial').document.querySelector(selector), WELCOME);
// Whether the files loaded for the welcome are in the page
const hasItsFiles = testPage => testPage.inDial(() => !!document.querySelector('script[src="/js/welcome.js"]'));
// A bookmark in the dial's folder, or a folder with none in it (no address); answers its id
const addTile = (testPage, title, url) => testPage.inHost(async tile => {
	const { app, browser } = backgroundPage();
	return (await browser.bookmarks.create({ parentId: app.rootFolder.id, ...tile })).id;
}, { title, url });
const removeTile = (testPage, id) => testPage.inHost(tileId => backgroundPage().browser.bookmarks.removeTree(tileId), id);

module.exports = {
	title: 'The welcome on an empty dial: when it shows, its close button, its tips',
	async run(testPage) {
		// ----- a new dial -----
		await testPage.loadBg();
		await testPage.loadDial();
		await waitForWelcome(testPage);
		const found = await testPage.inDial(selector => {
			const panel = document.querySelector(selector);
			return { tips: [...panel.querySelectorAll('li')].map(tip => tip.textContent), start: panel.querySelector('.qd-welcome-start').textContent,
				logo: panel.querySelector('img').getAttribute('src'), dir: panel.dir };
		}, WELCOME);
		testPage.check('its four tips name the menu items', found.tips.length === 4 && found.tips[1].includes('“Add to Quick Dial NG”') && !found.tips.some(tip => /\$\d|<b>/.test(tip)), found.tips);
		testPage.check('it says when the dial opens, and has the logo', /home page/.test(found.start) && found.logo === '/img/logo.svg' && found.dir === 'ltr', found);

		// ----- New bookmark: the same dialog as in the menu; the first tile takes the welcome away -----
		await testPage.dial().locator(WELCOME + ' .is-primary').click();
		const dialog = await testPage.answer({ values: ['https://site1.example/'] });
		await waitForNoWelcome(testPage);
		testPage.check('New bookmark adds the first tile, and the welcome goes', dialog.title === 'New bookmark' && dialog.error === null, dialog);
		await testPage.idle();
		const firstId = await testPage.inHost(() => backgroundPage().app.rootFolder.children[0].id);
		await testPage.loadDial();
		await testPage.idle();
		testPage.check('a dial with tiles has no welcome and doesn\'t load its files', !(await isShown(testPage)) && !(await hasItsFiles(testPage)));

		// ----- the last tile deleted: it is back; closed, it stays away from this page only -----
		await removeTile(testPage, firstId);
		await waitForWelcome(testPage);
		await testPage.dial().locator(WELCOME + ' .qd-welcome-close').click();
		await testPage.inDial(() => dialPage.draw());
		testPage.check('the close button takes it away, also after another drawing', !(await isShown(testPage)));
		await testPage.loadDial();
		await waitForWelcome(testPage);
		testPage.check('the next empty dial has it again', true);

		// ----- an empty folder is no empty dial -----
		const folderId = await addTile(testPage, 'Folder');
		await waitForNoWelcome(testPage);
		await testPage.idle();
		await testPage.loadDial('?path=/Folder');
		await testPage.idle();
		testPage.check('an empty folder on the dial has no welcome', !(await isShown(testPage)) && !(await hasItsFiles(testPage)));
		await removeTile(testPage, folderId);
		await testPage.idle();

		// ----- the settings it follows: the "Add to Quick Dial NG" menu item off, Hebrew -----
		await testPage.inDial(async () => window.QDClient.setSettings({ ...await window.QDClient.getSettings(), menuShowAdd: false, language: 'he_IL' }));
		await testPage.idle();
		await testPage.loadDial();
		await waitForWelcome(testPage);
		const inHebrew = await testPage.inDial(selector => {
			const panel = document.querySelector(selector);
			return { tips: panel.querySelectorAll('li').length, dir: panel.dir, lang: panel.lang, title: panel.querySelector('h1').textContent };
		}, WELCOME);
		testPage.check('in Hebrew it reads right to left, without the tip about a menu item that is off',
			inHebrew.tips === 3 && inHebrew.dir === 'rtl' && inHebrew.lang === 'he-IL' && /[א-ת]/.test(inHebrew.title), inHebrew);
	}
};
