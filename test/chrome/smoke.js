#!/usr/bin/env node
// A smoke test of the Chrome build in real Chrome: builds it (release/build-chrome.js), loads it in a fresh profile,
// serves a few local pages, and goes through what is different there: the service worker that is stopped and started again,
// the offscreen document, bookmarks, menus, links to Chrome's own pages, the goodbye page. See ../../chrome/README.md.
//
//   node chrome/smoke.js      (from test/, after npm ci) Playwright's Chromium, or
//   CHROME_BIN                another one: Chromium or Chrome for Testing (Google Chrome itself takes no extension this way)
//   QDNG_HEADFUL=1            with a window, to watch it
//   QDNG_PICTURES=<folder>    keeps screenshots of the pages there
'use strict';
const fs = require('fs'), http = require('http'), os = require('os'), path = require('path');
const { chromium } = require('playwright');
const { build } = require('../../release/build-chrome.js');

const WAIT_MS = 15000; // longest wait for something to happen
const POLL_MS = 50;
const SETTLE_MS = 700; // the worker's first look at the bookmarks (app.SYNC_DELAY), and the saves after it
const WINDOW_SIZE = { width: 1280, height: 900 };
const WELCOME = '.qd-welcome'; // on an empty dial (src/js/welcome.js)
const GOODBYE_PAGE = 'https://qdng.srv.if.ua/goodbye/uk/'; // app.GOODBYE_PAGE in Ukrainian: only its address is looked at, the page isn't loaded
const CONTROL_PAGE = 'smoke-test.html'; // an empty extension page, added to the build: the test's own calls run there
const SAMPLE = 0.5; // where a captured picture is looked at: its middle
const LARGE_PICTURE = 23e6; // characters of a picture: three are more than Chrome's 64 MB for a message
const RED_MIN = 180, OTHER_MAX = 80; // a pixel that counts as the capture page's red

const results = [];
const check = (name, passed, found) => {
	results.push(!!passed);
	console.log(`${passed ? 'ok' : 'not ok'} - ${name}${passed || found === undefined ? '' : `\n     got: ${JSON.stringify(found)}`}`);
};
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
async function waitFor(what, condition) { // until condition() answers something truthy; answers it
	let failure = '';
	for (const deadline = Date.now() + WAIT_MS; Date.now() < deadline; await wait(POLL_MS)) {
		try {
			const answer = await condition();
			if (answer) return answer;
		} catch (e) { failure = ': ' + e.message; }
	}
	throw new Error('timed out waiting for ' + what + failure);
}

// ---------- the local site ----------
const ICON = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="5" fill="#ff9900"/></svg>';
function serve() {
	const server = http.createServer((request, response) => {
		const isIcon = request.url === '/icon.svg';
		response.writeHead(200, { 'Content-Type': isIcon ? 'image/svg+xml' : 'text/html; charset=utf-8' });
		response.end(isIcon ? ICON : `<!DOCTYPE html><title>Page ${request.url.slice(1)}</title><link rel="icon" href="/icon.svg"><body style="background:#e00000"></body>`);
	});
	return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve(server)));
}

// ---------- the browser ----------
class Chrome {
	static async start(extensionDir) {
		const chrome = new Chrome();
		chrome.errors = [];
		chrome.context = await chromium.launchPersistentContext('', { executablePath: process.env.CHROME_BIN, headless: false, viewport: WINDOW_SIZE,
			args: [...(process.env.QDNG_HEADFUL ? [] : ['--headless=new']), '--no-sandbox', `--host-resolver-rules=MAP ${new URL(GOODBYE_PAGE).hostname} ~NOTFOUND`,
				`--disable-extensions-except=${extensionDir}`, `--load-extension=${extensionDir}`] });
		chrome.context.on('weberror', webError => chrome.errors.push(webError.error().message));
		chrome.context.on('serviceworker', worker => chrome.listenTo(worker));
		const worker = chrome.context.serviceWorkers()[0] || await chrome.context.waitForEvent('serviceworker', { timeout: WAIT_MS });
		chrome.listenTo(worker);
		chrome.base = worker.url().replace(/worker\.js$/, '');
		chrome.context.setDefaultTimeout(WAIT_MS);
		chrome.control = await chrome.open(CONTROL_PAGE);
		chrome.debug = await chrome.context.newCDPSession(chrome.control);
		return chrome;
	}
	listenTo(worker) {
		if (worker._isHeard) return;
		worker._isHeard = true;
		worker.on('console', message => { if (message.type() === 'error') this.errors.push('worker: ' + message.text()); });
	}
	/** Runs a function in an extension page: with the API, but without the worker's own objects. */
	run(pageFunction, arg) { return this.control.evaluate(pageFunction, arg); }
	send(message) { return this.run(request => browser.runtime.sendMessage(request), message); }
	async targets(type) { return (await this.debug.send('Target.getTargets')).targetInfos.filter(target => target.type === type && target.url.startsWith(this.base)); }
	/** Stops the service worker, as Chrome does after 30 seconds without work: its saves are done by then. */
	async stopWorker() {
		await wait(SETTLE_MS);
		for (const worker of await this.targets('service_worker')) await this.debug.send('Target.closeTarget', { targetId: worker.targetId });
		await waitFor('the worker to stop', async () => !(await this.targets('service_worker')).length);
	}
	async open(address) {
		const page = await this.context.newPage();
		await page.goto(address.includes(':') ? address : this.base + address);
		return page;
	}
	async openDial(query = '') {
		const page = await this.open('dial.html' + query);
		await page.waitForSelector('table.qd-grid', { state: 'attached' });
		return page;
	}
	picture(page, name) { return process.env.QDNG_PICTURES ? page.screenshot({ path: path.join(process.env.QDNG_PICTURES, name + '.png') }) : null; }
}
// The commands' numbers, as the pages send them
const Commands = Object.fromEntries([...fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'js', 'common.js'), 'utf8')
	.match(/Commands: Object\.freeze\(\{([\s\S]*?)\}\)/)[1].matchAll(/(\w+): (\d+)/g)].map(match => [match[1], +match[2]]));
const titlesOn = page => page.evaluate(() => [...document.querySelectorAll('table.qd-grid a')].filter(link => link.tile).map(link => link.tile.title));
const tilesOf = async chrome => (await chrome.send({ cmd: Commands.getFolder, path: '/' })).children;

// ---------- the checks ----------
async function checkBookmarks(chrome, site) {
	const newTab = await chrome.open('chrome://newtab');
	await newTab.waitForSelector('table.qd-grid', { state: 'attached' });
	check('a new tab is the dial', newTab.url() === chrome.base + 'dial.html', newTab.url());
	await newTab.waitForSelector(WELCOME);
	check('an empty dial has a title and a welcome', await newTab.title() === 'Quick Dial' && await newTab.locator(WELCOME + ' button').count() === 5, await newTab.title());
	const tips = await newTab.locator(WELCOME + ' li').allTextContents();
	check('its tips name the menu items', tips.length === 4 && tips[1].includes('Add to Quick Dial NG') && !tips.some(tip => /\$\d|welcomeTip/.test(tip)), tips);
	const closedDial = await chrome.openDial();
	await closedDial.locator(WELCOME + ' .qd-welcome-close').click();
	await closedDial.evaluate(() => window.dialPage.draw());
	await wait(SETTLE_MS);
	check('a closed welcome stays away from its page', await closedDial.locator(WELCOME).count() === 0);
	await closedDial.reload();
	await closedDial.waitForSelector(WELCOME);
	check('the next empty dial has it again', true);
	await closedDial.close();
	const folder = await waitFor('the dial\'s bookmarks folder', async () => (await chrome.run(() => browser.bookmarks.search({ title: 'Quick Dial' })))[0]);
	const [parent] = await chrome.run(id => browser.bookmarks.get(id), folder.parentId);
	check('its folder is made in Other bookmarks', parent.folderType === 'other', parent);

	await chrome.stopWorker();
	await chrome.run(({ parentId, url }) => browser.bookmarks.create({ parentId, title: 'added', url }), { parentId: folder.id, url: site + '/added' });
	await waitFor('the new bookmark on the dial', async () => (await titlesOn(newTab)).length === 1);
	check('a bookmark made while the worker is stopped comes to an open dial', true);
	check('the welcome goes with the first tile', await newTab.locator(WELCOME).count() === 0);

	await chrome.send({ cmd: Commands.createBookmark, path: '/', url: site + '/second', title: 'second' });
	await chrome.send({ cmd: Commands.createFolder, path: '/', name: 'Work' });
	await wait(SETTLE_MS);
	const kept = await chrome.run(id => browser.bookmarks.getChildren(id), folder.id), tiles = await tilesOf(chrome);
	check('tiles made on the dial are bookmarks, once each', kept.length === 3 && tiles.length === 3, { kept: kept.length, tiles });

	await chrome.stopWorker();
	await newTab.evaluate(id => QDClient.moveTile('/', id, 0), tiles[2].id);
	await waitFor('the moved tile', async () => (await titlesOn(newTab))[0] === 'Work');
	check('a tile moved while the worker is stopped shows in its new place', true);
	await newTab.close();
}

// With the mouse: Chrome keeps the dragged data back from the page until the drop
async function checkDragging(chrome) {
	const page = await chrome.openDial();
	// The first drawing comes from storage, which the move just before may not have reached yet
	const before = (await tilesOf(chrome)).map(tile => tile.title);
	await waitFor('the dial to show the tiles as they are', async () => String(await titlesOn(page)) === String(before));
	const middleOf = async index => { const box = await page.locator('table.qd-grid td').nth(index).boundingBox(); return [box.x + box.width / 2, box.y + box.height / 2]; };
	const [fromX, fromY] = await middleOf(0), [toX, toY] = await middleOf(1);
	await page.mouse.move(fromX, fromY);
	await page.mouse.down();
	await page.mouse.move(toX, toY, { steps: 10 });
	await page.mouse.up();
	await waitFor('the tiles to swap', async () => (await titlesOn(page))[0] === before[1]);
	const after = await titlesOn(page);
	check('a tile dragged to another cell swaps with the one there', after[1] === before[0], { before, after });
	await page.close();
}

async function checkPictures(chrome, site) {
	const page = await chrome.openDial();
	const tileFor = async address => (await tilesOf(chrome)).find(tile => tile.url === site + address);
	const icon = await waitFor('the site icons', async () => { const tile = await tileFor('/second'); return tile.image === '1' && tile; });
	check('a new tile gets the site\'s icon and title', icon.imageSource === 1 && icon.title === 'Page second', icon);

	const { id } = await tileFor('/added');
	await chrome.send({ cmd: Commands.capturePage, path: '/', id });
	const captured = await tileFor('/added'), images = await chrome.send({ cmd: Commands.getImages, ids: [id] });
	const pixel = await chrome.run(async ({ image, sample }) => {
		const bitmap = await createImageBitmap(await (await fetch(image)).blob()), canvas = new OffscreenCanvas(bitmap.width, bitmap.height), context = canvas.getContext('2d');
		context.drawImage(bitmap, 0, 0);
		return [...context.getImageData(bitmap.width * sample, bitmap.height * sample, 1, 1).data];
	}, { image: images[id], sample: SAMPLE });
	check('Capture page takes a picture of the page', captured.imageSource === undefined && pixel[0] > RED_MIN && pixel[1] < OTHER_MAX && pixel[2] < OTHER_MAX, { captured, pixel });

	await chrome.stopWorker();
	await chrome.send({ cmd: Commands.refreshTile, path: '/', id });
	const after = await chrome.send({ cmd: Commands.getImages, ids: [id] });
	check('Refresh leaves a captured picture as it is', after[id] === images[id] && (await tileFor('/added')).imageSource === undefined);
	const folder = (await tilesOf(chrome)).find(tile => tile.title === 'Work');
	await chrome.send({ cmd: Commands.capturePage, path: '/', id: folder.id });
	check('Capture page works for a folder', (await tilesOf(chrome)).find(tile => tile.title === 'Work').image === '1');
	const letter = await chrome.send({ cmd: Commands.findSiteIcons, url: site + '/second', title: 'x' });
	check('Properties gets the site\'s icons and a letter tile', letter.icons.length === 1 && /^data:image\/webp/.test(letter.letter), letter);
	await page.reload();
	await page.waitForSelector('table.qd-grid', { state: 'attached' });
	await wait(SETTLE_MS);
	await chrome.picture(page, 'dial');
	await page.close();

	await chrome.stopWorker();
	const newTab = await chrome.openDial();
	const shown = await waitFor('the pictures in a new tab', async () => {
		const pictures = await newTab.evaluate(() => [...document.querySelectorAll('table.qd-grid a')].filter(link => link.tile).map(link => link.firstChild.style.backgroundImage.slice(0, 15)));
		return pictures.length === 3 && pictures.every(picture => picture === 'url("data:image') && pictures;
	});
	check('a new tab shows the tiles and their pictures without starting the worker', shown && !(await chrome.targets('service_worker')).length);
	await newTab.close();
	await checkTileCopies(chrome);
}

// The dial shows copies of the pictures in the size of its tiles (chrome/js/tilecopies.js), made after its first drawing
async function checkTileCopies(chrome) {
	const stored = () => chrome.run(async () => {
		const sizeOf = async picture => { const image = await createImageBitmap(await (await fetch(picture)).blob()); return [image.width, image.height]; };
		const all = await browser.storage.local.get(null), pictures = [];
		for (const key of Object.keys(all).filter(name => name.startsWith('img_'))) {
			const copy = all[key.replace('img_', 'copy_')];
			pictures.push({ key, size: await sizeOf(all[key]), box: copy && copy.box, copySize: copy && copy.picture && await sizeOf(copy.picture) });
		}
		return pictures;
	});
	const isFitting = ({ size, box, copySize }) => copySize[0] < size[0] && copySize[1] >= box.height;
	const made = await waitFor('a copy of every picture', async () => { const pictures = await stored(); return pictures.length === 3 && pictures.every(({ copySize }) => copySize) && pictures; });
	check('every picture has a smaller copy, still as large as its tile', made.every(isFitting), made);
	const shownKinds = page => page.evaluate(async () => {
		const all = await browser.storage.local.get(null), kinds = [];
		for (const link of [...document.querySelectorAll('table.qd-grid a')].filter(shown => shown.tile)) {
			const shown = link.firstChild.style.backgroundImage.slice('url("'.length, -'")'.length), { picture } = all['copy_' + link.tile.id] || {};
			kinds.push(shown === picture ? 'copy' : shown === all['img_' + link.tile.id] ? 'picture' : 'none');
		}
		return kinds.join();
	});
	const showing = (page, kinds) => waitFor('the dial to show ' + kinds, async () => await shownKinds(page) === kinds);
	const page = await chrome.openDial();
	await showing(page, 'copy,copy,copy');
	check('the next dial shows the copies', true);
	await page.setViewportSize({ width: WINDOW_SIZE.width * 2, height: WINDOW_SIZE.height * 2 });
	await showing(page, 'picture,picture,picture');
	check('tiles that grow with the window get the pictures themselves', true);
	await page.close();
	const [tile] = await tilesOf(chrome);
	const NEW_SIZE = 40; // smaller than its tile: shown as it is
	const picture = await chrome.run(size => {
		const canvas = document.createElement('canvas');
		canvas.width = canvas.height = size;
		return canvas.toDataURL('image/webp');
	}, NEW_SIZE);
	await chrome.send({ cmd: Commands.updateTile, id: tile.id, value: { image: picture } });
	const changed = (await stored()).find(({ key }) => key === 'img_' + tile.id);
	check('a new picture takes the copy of the old one away', changed.size[0] === NEW_SIZE && !changed.copySize, changed);
}

// Shows each folder and waits until the worker has stored what its tiles lacked: from then on the dial doesn't need it
async function showOnce(chrome, paths) {
	for (const path of paths) {
		const page = await chrome.openDial('?path=' + encodeURIComponent(path));
		let before = null;
		await waitFor('the storage to rest', async () => {
			await wait(SETTLE_MS);
			const names = await page.evaluate(async () => Object.keys(await browser.storage.local.get(null)).sort().join()), isResting = names === before;
			before = names;
			return isResting;
		});
		await page.close();
	}
}
// A folder opens in the page itself, in a real new tab (whose address Chrome shows as its own) and without the worker
async function checkFolders(chrome, site) {
	const folder = (await tilesOf(chrome)).find(tile => tile.title === 'Work');
	await chrome.run(({ parentId, url }) => browser.bookmarks.create({ parentId, title: 'inside', url }), { parentId: folder.id, url: site + '/inside' });
	const insideTiles = async () => (await chrome.send({ cmd: Commands.getFolder, path: '/Work/' })).children;
	const inside = await waitFor('the tile in the folder', async () => (await insideTiles())[0]);
	await chrome.send({ cmd: Commands.useSiteIcon, path: '/Work/', id: inside.id }); // with its picture made, the page has nothing to ask the worker for
	await waitFor('its picture', async () => (await insideTiles())[0].image === '1');
	await showOnce(chrome, ['/', '/Work']);
	await chrome.stopWorker();
	const page = await chrome.open('chrome://newtab');
	await page.waitForSelector('a.is-folder');
	const topTitles = await titlesOn(page);
	await page.evaluate(() => { window.isSamePage = true; });
	await page.click('a.is-folder');
	await waitFor('the folder', async () => await page.title() === 'Work');
	const opened = { titles: await titlesOn(page), address: page.url(), isSamePage: await page.evaluate(() => window.isSamePage) };
	check('a folder opens in the same page, under its own address', String(opened.titles) === 'Page inside' && opened.address.endsWith('&path=%2FWork') && opened.isSamePage, opened);
	await page.evaluate(() => { history.back(); });
	await waitFor('the top folder', async () => await page.title() === 'Quick Dial');
	const back = { titles: await titlesOn(page), isSamePage: await page.evaluate(() => window.isSamePage), workers: (await chrome.targets('service_worker')).length };
	check('the browser\'s Back returns to the tiles, and the worker isn\'t started for any of it', String(back.titles) === String(topTitles) && back.isSamePage && !back.workers, back);
	await page.evaluate(() => { history.forward(); });
	await waitFor('the folder again', async () => await page.title() === 'Work');
	await page.reload();
	await waitFor('the folder after a reload', async () => await page.title() === 'Work');
	await page.click('a.is-back');
	await waitFor('the top folder from the Back tile', async () => await page.title() === 'Quick Dial');
	check('after a reload the Back tile still goes back in the tab\'s history', await page.evaluate(() => history.state === null), await page.evaluate(() => history.state));
	await page.close();
	await chrome.run(id => browser.bookmarks.remove(id), inside.id);
	await waitFor('the folder to be empty', async () => !(await insideTiles()).length);
}

async function checkMenus(chrome) {
	await chrome.stopWorker();
	const settingsPage = chrome.context.waitForEvent('page', { timeout: WAIT_MS });
	const items = await chrome.run(async () => (await browser.storage.session.get('menus')).menus);
	const described = JSON.parse(items), ids = described.map(item => item.id);
	const missing = await chrome.run(async all => { // an item Chrome doesn't have can't be updated
		const answers = await Promise.all(all.map(id => browser.contextMenus.update(id, {}).then(() => null, () => id)));
		return answers.filter(Boolean);
	}, ids);
	check('Chrome has every menu item', ids.length > 10 && !missing.length, { ids, missing });
	const placesOf = id => String(described.find(item => item.id === id).contexts || 'page'); // Chrome shows an item that names none on pages only
	const misplaced = described.filter(item => item.parentId && placesOf(item.id) !== placesOf(item.parentId)).map(item => item.title || item.id);
	check('the items of a submenu show where it does (a tile\'s menu opens)', !misplaced.length, misplaced);
	await chrome.send({ cmd: Commands.getSettings }); // starts the worker
	const worker = await waitFor('the worker', () => chrome.context.serviceWorkers().at(-1));
	await worker.evaluate(() => chrome.contextMenus.onClicked.dispatch({ menuItemId: 'toolbarSettings' }, { id: 1 }));
	const page = await settingsPage;
	check('a click on a menu item does its work', page.url().endsWith('html/settings.html'), page.url());
	await page.close();
}

async function checkSettings(chrome) {
	const page = await chrome.open('html/settings.html?tab=tiles');
	const errorsBefore = chrome.errors.length;
	await page.waitForFunction(() => window.settingsPage && settingsPage.settings);
	const shown = await page.evaluate(() => ({ kinds: [...GridNewTilePicture.options].map(option => option.value), changes: settingsPage.changes.isDirty() }));
	check('Settings offers the pictures Chrome can make, and starts without changes', shown.kinds.join() === '1' && !shown.changes, shown);
	await chrome.picture(page, 'settings-tiles');
	await page.evaluate(() => TabBackupButton.click());
	check('the steps for the original Quick Dial are not shown', !await page.isVisible('#BtnCopySnippet'));
	await chrome.picture(page, 'settings-backup');
	await page.evaluate(() => TabPageButton.click());
	check('its texts speak of Chrome', !/Firefox/.test(await page.evaluate(() => document.body.innerText)));
	await chrome.picture(page, 'settings-page');

	await page.selectOption('#Language', 'uk');
	await page.click('#BtnApply');
	await page.waitForFunction(() => document.documentElement.lang === 'uk');
	await chrome.stopWorker();
	const dial = await chrome.openDial();
	check('the language chosen in Settings reaches the pages and the menus',
		await dial.evaluate(() => QDCommon.language()) === 'uk' && (await chrome.run(async () => (await browser.storage.session.get('menus')).menus)).includes('Налаштування'));
	await page.selectOption('#Language', 'he_IL');
	await page.click('#BtnApply');
	await page.waitForFunction(() => document.documentElement.dir === 'rtl');
	check('Hebrew too', true);
	await page.selectOption('#Language', '');
	await page.click('#BtnApply');
	await page.waitForFunction(() => document.documentElement.lang === 'en');
	check('no errors on Settings', chrome.errors.length === errorsBefore, chrome.errors.slice(errorsBefore));
	await dial.close();
	await page.close();
}

async function checkBackup(chrome, site) {
	const backup = await chrome.send({ cmd: Commands.exportData });
	const again = await chrome.send({ cmd: Commands.importData, data: backup });
	check('a backup imports again', again.matched === 3 && again.created === 0 && again.images === Object.keys(backup.images).length, again);
	// As Firefox writes it: a folder in the Bookmarks Menu, screenshots for new tiles, Firefox's bookmark ids
	const picture = Object.values(backup.images)[0];
	const fromFirefox = { format: backup.format, version: backup.version, images: { abcdefghijkl: picture },
		settings: { ...backup.settings, grid: { ...backup.settings.grid, root: '/menu/From Firefox', newTilePicture: 0 } },
		node: { id: 'root12345678', type: 1, title: 'From Firefox', children: [{ type: 0 }, { id: 'abcdefghijkl', type: 2, title: 'Page x', url: site + '/x', image: '1' }] } };
	const imported = await chrome.send({ cmd: Commands.importData, data: fromFirefox });
	const settings = await chrome.send({ cmd: Commands.getSettings }), tiles = await tilesOf(chrome);
	check('a backup from Firefox imports, with its places and pictures', imported.created === 1 && imported.images === 1 && settings.grid.newTilePicture === 1
		&& tiles.length === 2 && tiles[0].type === 0 && tiles[1].image === '1', { imported, tiles });
	await checkBackupMessages(chrome, backup);
	await chrome.send({ cmd: Commands.importData, data: backup });
}

// What Settings says after an import in another language, and of a backup larger than Chrome can carry in one message
async function checkBackupMessages(chrome, backup) {
	const page = await chrome.open('html/settings.html?tab=backup');
	const isReady = language => page.waitForFunction(lang => document.documentElement.lang === lang && window.settingsPage && settingsPage.settings, language);
	const importFile = content => page.setInputFiles('#ImportFile', { name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(content)) })
		.then(() => page.click('.qd-dialog .is-danger'));
	await isReady('en');
	await importFile({ ...backup, settings: { ...backup.settings, language: 'de' } });
	await isReady('de');
	await wait(SETTLE_MS);
	const report = await page.textContent('#ImportStatus');
	check('an import in another language says what it did', /^Importiert: /.test(report), report);

	const pictured = (await tilesOf(chrome)).filter(tile => tile.type !== 0).slice(0, 3);
	for (const { id } of pictured) { // over 64 MB together
		await chrome.run(({ cmd, tileId, size }) => browser.runtime.sendMessage({ cmd, id: tileId, value: { image: 'data:image/webp;base64,' + 'A'.repeat(size) } }),
			{ cmd: Commands.updateTile, tileId: id, size: LARGE_PICTURE });
	}
	await page.click('#BtnExport');
	const reason = await waitFor('the export to fail', () => page.evaluate(() => !ImportStatus.hidden && ImportStatus.textContent));
	check('a backup too large for Chrome says so', reason === 'Export fehlgeschlagen: Chrome kann keine Sicherung über 64 MB verarbeiten.', reason);
	await page.close();
}

async function checkLinks(chrome) {
	const address = 'chrome://version/';
	await chrome.send({ cmd: Commands.createBookmark, path: '/', url: address, title: 'version' });
	const page = await chrome.openDial();
	const link = await waitFor('the tile', () => page.$(`a[href="${address}"]`));
	await link.click();
	await waitFor('the browser\'s page', () => /^(chrome|edge):\/\/version\/$/.test(page.url())); // Edge gives it its own name
	check('a tile opens one of Chrome\'s own pages', true);
	await page.close();
}

// The last check: the extension and its pages are gone after it
async function checkGoodbye(chrome) {
	const settings = await chrome.send({ cmd: Commands.getSettings });
	await chrome.send({ cmd: Commands.setSettings, settings: { ...settings, language: 'uk' } });
	await wait(SETTLE_MS);
	const debug = await chrome.context.newCDPSession(await chrome.open('about:blank'));
	const addresses = async () => (await debug.send('Target.getTargets')).targetInfos.filter(target => target.type === 'page').map(target => target.url);
	chrome.run(() => browser.management.uninstallSelf()).catch(() => {}); // Its page closes before it can answer
	await waitFor('the goodbye page', async () => (await addresses()).some(address => address === GOODBYE_PAGE));
	check('removing the extension opens the goodbye page, in the language chosen in Settings', true);
}

async function main() {
	const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'qdng-chrome-')), extensionDir = path.join(workDir, 'extension');
	const server = await serve(), site = `http://127.0.0.1:${server.address().port}`;
	let chrome;
	try {
		build(extensionDir);
		fs.writeFileSync(path.join(extensionDir, CONTROL_PAGE), '<!DOCTYPE html><title>Smoke test</title>');
		chrome = await Chrome.start(extensionDir);
		console.log('Chrome ' + chrome.context.browser()?.version());
		for (const checks of [checkBookmarks, checkDragging, checkPictures, checkFolders, checkMenus, checkSettings, checkBackup, checkLinks, checkGoodbye]) {
			await checks(chrome, site).catch(e => check(checks.name, false, e.message));
		}
		check('no script errors', !chrome.errors.length, chrome.errors);
	} finally {
		if (chrome) await chrome.context.close();
		server.close();
		fs.rmSync(workDir, { recursive: true, force: true });
	}
	const failed = results.filter(passed => !passed).length;
	console.log(`${results.length - failed} of ${results.length} checks passed`);
	process.exit(failed ? 1 : 0);
}
main().catch(e => { console.error(e); process.exit(1); });
