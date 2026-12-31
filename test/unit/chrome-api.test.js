// The Chrome version's `browser` (chrome/js/api.js): the menus as the background scripts describe them for Firefox, on
// top of a simulated Chrome.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

const API_FILE = path.join(__dirname, '..', '..', 'chrome', 'js', 'api.js');
const settle = () => new Promise(resolve => setImmediate(resolve));

/** A service worker that has just started: its `browser`, the menu items Chrome has, and the user's click on one of them. */
function startWorker() {
	const chromeItems = [], listeners = {}, session = {};
	const event = name => ({ addListener: listener => { listeners[name] = listener; } });
	const chromeApi = {
		bookmarks: { onCreated: event('created'), onChanged: event('changed'), onMoved: event('moved'), onRemoved: event('removed') },
		contextMenus: { onClicked: event('clicked'), removeAll: async () => { chromeItems.length = 0; }, create: item => { chromeItems.push(item); } },
		action: { onClicked: event('toolbar') },
		runtime: { onMessage: event('message'), getURL: file => 'chrome-extension://id/' + file },
		storage: { session: { get: async () => ({ ...session }), set: async values => { Object.assign(session, values); } } }
	};
	const self = { browser: chromeApi };
	vm.runInNewContext(fs.readFileSync(API_FILE, 'utf8'), { self, console });
	return { browser: self.browser, chromeItems, click: menuItemId => listeners.clicked({ menuItemId }, { id: 1 }) };
}

test('the menus in Chrome', async suite => {
	await suite.test('the click that starts the worker does its work, whichever item it was on', async () => {
		const { browser, click } = startWorker(), done = [];
		click('last');
		browser.contextMenus.create({ id: 'first', title: 'First', onclick: () => done.push('first') });
		browser.contextMenus.create({ id: 'last', title: 'Last', onclick: () => done.push('last') });
		await settle();
		assert.deepEqual(done, ['last']);
	});
	await suite.test('the items of a submenu show in the same places as their parent, at every depth', async () => {
		const { browser, chromeItems } = startWorker();
		browser.contextMenus.create({ id: 'tile', title: 'Tile', contexts: ['link'] });
		browser.contextMenus.create({ id: 'picture', parentId: 'tile', title: 'Picture' });
		browser.contextMenus.create({ id: 'refresh', parentId: 'picture', title: 'Refresh' });
		await settle();
		assert.deepEqual(chromeItems.map(item => [item.id, String(item.contexts)]), [['tile', 'link'], ['picture', 'link'], ['refresh', 'link']]);
	});
	await suite.test('the addresses an item shows for are Chrome\'s, of the page and of the link', async () => {
		const { browser, chromeItems } = startWorker(), dial = 'moz-extension://*/dial.html';
		browser.contextMenus.create({ id: 'capture', title: 'Capture', documentUrlPatterns: [dial, 'ftp://*/*'], targetUrlPatterns: ['https://*/*', dial + '?*&path=*'] });
		await settle();
		const [{ documentUrlPatterns, targetUrlPatterns }] = chromeItems;
		assert.deepEqual([[...documentUrlPatterns], [...targetUrlPatterns]], [['chrome-extension://id/dial.html'], ['https://*/*', 'chrome-extension://id/dial.html?*&path=*']]);
	});
});
