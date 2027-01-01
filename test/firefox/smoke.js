#!/usr/bin/env node
// A smoke test in real Firefox: the integration suites (../integration) run in Chromium against a simulated API, so
// what only Firefox does is checked here. It installs src/ as a temporary add-on through geckodriver (WebDriver, no
// npm package) in a fresh profile, serves a few local pages, and checks: a new dial shows the welcome, then a bookmarks folder's tiles;
// a folder opens in the dial's page;
// Capture page takes the whole page at 150% display scaling, and the dial is shown again afterwards; a folder under
// /toolbar/ works as the dial's folder; a backup imports again; removing the add-on opens the goodbye page. It also reports whether Firefox still gives drawWindow
// to extensions (Refresh from a frame).
// See ../README.md.
//
//   node firefox/smoke.js            (from test/) Firefox and geckodriver from the PATH
//   FIREFOX_BIN, GECKODRIVER         other places for them; QDNG_SRC another source folder (the package without comments)
//   QDNG_HEADFUL=1                   with a window, to watch it
'use strict';
const http = require('http'), net = require('net'), path = require('path');
const { spawn } = require('child_process');

const ADDON_ID = 'quickdial-ng@yuriywozniak';
const ADDON_UUID = '7d1c9f4e-5b1a-4c6e-9a3e-2f0d8c4b6a10'; // fixed, so the dial's address is known (extensions.webextensions.uuids)
const DIAL = `moz-extension://${ADDON_UUID}/dial.html`;
const SRC = path.resolve(process.env.QDNG_SRC || path.join(__dirname, '..', '..', 'src'));
const GOODBYE_PAGE = 'https://qdng.srv.if.ua/goodbye/'; // app.GOODBYE_PAGE: only its address is looked at, the page isn't loaded
const DISPLAY_SCALE = 1.5; // layout.css.devPixelsPerPx: a display at 150%, where Capture page once lost the right third (0.10.1)
const STRIPE_PERCENT = 80; // the capture page: red up to here, then a green stripe to the right edge
const SAMPLE_X = 0.95, SAMPLE_Y = 0.1; // where the tile picture must be green: inside the stripe, near the top
const GREEN_MIN = 120, OTHER_MAX = 110; // a pixel that counts as the stripe's green
const WAIT_MS = 30000; // longest wait for the dial or a page
const POLL_MS = 250;
const SCRIPT_TIMEOUT_MS = 90000; // one step in the page, a capture included
const WINDOW_SIZE = { width: 1280, height: 900 };

const results = [];
const check = (name, passed, detail = '') => {
	results.push(passed);
	console.log(`${passed ? 'ok' : 'not ok'} - ${name}${detail ? ` (${detail})` : ''}`);
};
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

// ---------- the local site ----------
const PAGES = {
	'/stripes': '<!DOCTYPE html><title>Stripes</title><style>html,body{margin:0;height:100%}'
		+ `body{background:linear-gradient(to right,#d00000 ${STRIPE_PERCENT}%,#00c000 ${STRIPE_PERCENT}%)}</style><body></body>`,
	'/other': '<!DOCTYPE html><title>Other page</title><body style="background:#2040a0"><h1>Other</h1></body>',
	'/toolbar': '<!DOCTYPE html><title>Toolbar page</title><body><h1>Toolbar</h1></body>',
};
function serve() {
	const server = http.createServer((request, response) => {
		const page = PAGES[new URL(request.url, 'http://localhost').pathname];
		response.writeHead(page ? 200 : 404, { 'Content-Type': 'text/html; charset=utf-8' });
		response.end(page || 'not found');
	});
	return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve(server)));
}

// ---------- geckodriver ----------
const freePort = () => new Promise(resolve => {
	const probe = net.createServer().listen(0, '127.0.0.1', () => { const { port } = probe.address(); probe.close(() => resolve(port)); });
});
async function startDriver() {
	const port = await freePort();
	// System access: the dial's moz-extension: address is opened from the browser window (open)
	const driver = spawn(process.env.GECKODRIVER || 'geckodriver', ['--port', String(port), '--allow-system-access'], { stdio: ['ignore', 'ignore', 'pipe'] });
	let errors = '';
	driver.stderr.on('data', data => { errors += data; });
	driver.on('error', e => { errors += e.message; });
	const base = `http://127.0.0.1:${port}`;
	for (const deadline = Date.now() + WAIT_MS; Date.now() < deadline; await wait(POLL_MS)) {
		try { if ((await fetch(base + '/status')).ok) return { driver, base }; } catch { /* not listening yet */ }
		if (driver.exitCode != null) break;
	}
	driver.kill();
	throw new Error('geckodriver did not start: ' + errors.trim());
}
async function command(base, method, url, body) {
	const response = await fetch(base + url, { method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
	const answer = await response.json();
	if (!response.ok) throw new Error(`${method} ${url}: ${answer.value && answer.value.message || response.status}`);
	return answer.value;
}
async function openFirefox(base) {
	const firefoxOptions = {
		args: process.env.QDNG_HEADFUL ? [] : ['-headless'],
		prefs: {
			'extensions.webextensions.uuids': JSON.stringify({ [ADDON_ID]: ADDON_UUID }),
			'layout.css.devPixelsPerPx': String(DISPLAY_SCALE),
			'network.dns.localDomains': new URL(GOODBYE_PAGE).hostname, // this computer, where nothing answers: the test never visits the website
		},
	};
	if (process.env.FIREFOX_BIN) firefoxOptions.binary = process.env.FIREFOX_BIN;
	const session = await command(base, 'POST', '/session', { capabilities: { alwaysMatch: { browserName: 'firefox', 'moz:firefoxOptions': firefoxOptions } } });
	const url = suffix => `/session/${session.sessionId}${suffix}`;
	await command(base, 'POST', url('/timeouts'), { script: SCRIPT_TIMEOUT_MS });
	await command(base, 'POST', url('/window/rect'), WINDOW_SIZE);
	// Runs a script in the browser window itself, with Firefox's own objects
	const runInWindow = async (script, ...args) => {
		await command(base, 'POST', url('/moz/context'), { context: 'chrome' });
		try { return await command(base, 'POST', url('/execute/sync'), { script, args }); }
		finally { await command(base, 'POST', url('/moz/context'), { context: 'content' }); }
	};
	return {
		version: session.capabilities.browserVersion,
		installAddon: folder => command(base, 'POST', url('/moz/addon/install'), { path: folder, temporary: true }),
		removeAddon: id => command(base, 'POST', url('/moz/addon/uninstall'), { id }),
		tabAddresses: () => runInWindow('return gBrowser.browsers.map(browser => browser.currentURI.spec);'),
		// Opens an address in the current tab as the user would: WebDriver itself refuses moz-extension: addresses
		open: async address => {
			await runInWindow('window.openTrustedLinkIn(arguments[0], "current");', address);
			for (const deadline = Date.now() + WAIT_MS; Date.now() < deadline; await wait(POLL_MS))
				if (await command(base, 'GET', url('/url')).catch(() => '') === address) return;
			throw new Error(`${address} did not open`);
		},
		// Runs pageFunction(...args) in the current page and answers what its promise resolves with
		run: async (pageFunction, ...args) => {
			const script = `const done = arguments[arguments.length - 1];
				Promise.resolve().then(() => (${pageFunction})(...Array.from(arguments).slice(0, -1)))
					.then(value => done({ value }), e => done({ error: String(e) + (e && e.stack ? ' @ ' + e.stack.split('\\n')[0] : '') }));`;
			const answer = await command(base, 'POST', url('/execute/async'), { script, args });
			if (answer && answer.error) throw new Error(answer.error);
			return answer ? answer.value : null; // null: the page went away before answering (the dial reloads for another folder)
		},
		close: () => command(base, 'DELETE', url('')).catch(() => {}),
	};
}

// ---------- in the dial page ----------
// Waits until the dial shows tiles for exactly these addresses; answers what it shows
async function dialShows(firefox, addresses) {
	let shown = [];
	for (const deadline = Date.now() + WAIT_MS; Date.now() < deadline; await wait(POLL_MS)) {
		shown = await firefox.run(() => [...document.querySelectorAll('a')].filter(link => link.tile && link.tile.url).map(link => link.tile.url).sort());
		if (JSON.stringify(shown) === JSON.stringify([...addresses].sort())) break;
	}
	return shown;
}
async function openDial(firefox) {
	await firefox.open(DIAL);
	await firefox.run(async (waitMs, pollMs) => {
		for (const deadline = Date.now() + waitMs; !(window.dialPage && dialPage.settings && dialPage.folder); await new Promise(resolve => setTimeout(resolve, pollMs)))
			if (Date.now() > deadline) throw new Error('the dial did not load');
	}, WAIT_MS, POLL_MS);
}

// ---------- the checks ----------
async function checkDial(firefox, site) {
	await openDial(firefox);
	const welcome = await firefox.run(async (waitMs, pollMs) => {
		const isShown = () => !!document.querySelector('.qd-welcome');
		for (const deadline = Date.now() + waitMs; !isShown() && Date.now() < deadline;) await new Promise(resolve => setTimeout(resolve, pollMs));
		const panel = document.querySelector('.qd-welcome');
		return panel && { width: panel.getBoundingClientRect().width, start: panel.querySelector('.qd-welcome-start').innerText };
	}, WAIT_MS, POLL_MS);
	check('a new dial, with no tiles, shows the welcome', !!welcome && welcome.width > 0 && /home page/.test(welcome.start), JSON.stringify(welcome));
	const addresses = [site + '/stripes', site + '/other'];
	const found = await firefox.run(async (urls, waitMs, pollMs) => {
		const background = (await browser.runtime.getBackgroundPage()).app;
		for (const deadline = Date.now() + waitMs; !background.rootFolder.id && Date.now() < deadline;) await new Promise(resolve => setTimeout(resolve, pollMs));
		const folderId = background.rootFolder.id; // Bookmarks Menu › Quick Dial, made at the start
		if (!folderId) return { root: background.settings.grid.root, menu: (await browser.bookmarks.getChildren('menu________')).map(item => item.title) };
		for (const url of urls) await browser.bookmarks.create({ parentId: folderId, url, title: url });
		return null;
	}, addresses, WAIT_MS, POLL_MS);
	if (found) throw new Error(`no bookmarks folder for the dial (root "${found.root}", Bookmarks Menu: ${found.menu.join(', ')})`);
	const shown = await dialShows(firefox, addresses);
	check('the welcome goes with the first tiles', !(await firefox.run(() => !!document.querySelector('.qd-welcome'))));
	check('the dial shows the tiles of its bookmarks folder', shown.length === addresses.length, shown.join(', '));
	return addresses;
}

// A folder opens in the dial's own page, and the browser's Back returns from it
async function checkFolder(firefox, address) {
	const found = await firefox.run(async (url, waitMs, pollMs) => {
		const background = (await browser.runtime.getBackgroundPage()).app;
		const until = async condition => { for (const deadline = Date.now() + waitMs; !condition() && Date.now() < deadline;) await new Promise(resolve => setTimeout(resolve, pollMs)); };
		const tiles = () => [...document.querySelectorAll('a')].filter(link => link.tile).map(link => link.tile.title);
		const folder = await browser.bookmarks.create({ parentId: background.rootFolder.id, title: 'Folder', type: 'folder' });
		await browser.bookmarks.create({ parentId: folder.id, url, title: 'Inside' });
		await until(() => { const tile = background.rootFolder.children.find(child => child.id === folder.id); return tile && tile.children.length && document.querySelector('a.is-folder'); });
		const before = document.title;
		document.querySelector('a.is-folder').click();
		await until(() => document.title === 'Folder');
		const opened = { path: new URL(location.href).searchParams.get('path'), hasBack: !!document.querySelector('a.is-back'), tiles: tiles().length };
		history.back();
		await until(() => document.title === before);
		const returned = { isTop: !location.search, hasFolder: tiles().includes('Folder') };
		await browser.bookmarks.removeTree(folder.id);
		await until(() => !document.querySelector('a.is-folder'));
		return { opened, returned };
	}, address, WAIT_MS, POLL_MS);
	check('a folder opens in the same page, and the browser\'s Back returns from it',
		found.opened.path === '/Folder' && found.opened.hasBack && found.opened.tiles === 1 && found.returned.isTop && found.returned.hasFolder, JSON.stringify(found));
}

async function checkCapture(firefox, address) {
	const found = await firefox.run(async (url, sampleX, sampleY, waitMs, pollMs) => {
		const background = (await browser.runtime.getBackgroundPage()).app;
		const tile = background.rootFolder.children.find(child => child && child.url === url);
		const pictureOf = async () => (await background.Images.get([tile.id]))[tile.id];
		// A new tile gets its first picture from Refresh (a frame, at the page's own size). Capture page called while that
		// runs answers with the same Refresh (TilePictures._loadOnce), and the check would pass on Refresh's picture.
		for (const deadline = Date.now() + waitMs; (tile.__isLoading || !await pictureOf()) && Date.now() < deadline;)
			await new Promise(resolve => setTimeout(resolve, pollMs));
		if (tile.__isLoading) return { scale: window.devicePixelRatio, pixel: null, problem: 'Refresh of the new tile did not end' };
		const fromNewTab = background.SiteInfos.fromNewTab; // counted, to be sure the picture is Capture page's own
		let tabsOpened = 0;
		background.SiteInfos.fromNewTab = (...args) => { tabsOpened++; return fromNewTab(...args); };
		// A tab to the right of the dial: the one Firefox itself shows when the capture tab, opened last, closes
		const dialTab = await browser.tabs.getCurrent(), neighbour = await browser.tabs.create({ url: 'about:blank', active: false });
		const tabsBefore = (await browser.tabs.query({})).length;
		try { await background.TilePictures.capturePage(tile); } finally { background.SiteInfos.fromNewTab = fromNewTab; }
		for (const deadline = Date.now() + waitMs; (await browser.tabs.query({})).length > tabsBefore && Date.now() < deadline;) await new Promise(resolve => setTimeout(resolve, pollMs));
		const dialShownAgain = (await browser.tabs.get(dialTab.id)).active;
		await browser.tabs.remove(neighbour.id);
		if (!tabsOpened) return { scale: window.devicePixelRatio, pixel: null, problem: 'Capture page opened no tab' };
		const picture = await pictureOf();
		if (!picture) return { scale: window.devicePixelRatio, pixel: null, problem: 'no picture' };
		const image = new Image();
		image.src = picture;
		await image.decode();
		const canvas = document.createElement('canvas');
		canvas.width = image.naturalWidth;
		canvas.height = image.naturalHeight;
		const context = canvas.getContext('2d');
		context.drawImage(image, 0, 0);
		const pixel = [...context.getImageData(Math.floor(canvas.width * sampleX), Math.floor(canvas.height * sampleY), 1, 1).data].slice(0, 3);
		return { scale: window.devicePixelRatio, pixel, dialShownAgain };
	}, address, SAMPLE_X, SAMPLE_Y, WAIT_MS, POLL_MS);
	check(`the display is scaled to ${DISPLAY_SCALE * 100}%`, found.scale === DISPLAY_SCALE, `devicePixelRatio ${found.scale}`);
	const [red, green, blue] = found.pixel || [];
	check('Capture page takes the whole page at that scale (the right edge is in the picture)',
		!!found.pixel && green >= GREEN_MIN && red <= OTHER_MAX && blue <= OTHER_MAX, found.pixel ? `pixel near the right edge rgb(${found.pixel})` : found.problem);
	check('after Capture page the dial is shown again, though another tab is next to the capture tab', found.dialShownAgain === true);
}

// Not a pass or fail: whether Refresh can still draw a page in a frame (SiteInfos.fromFrame, backlog R3-11)
async function reportDrawWindow(firefox, address) {
	const found = await firefox.run(async url => {
		const page = await browser.runtime.getBackgroundPage();
		const hasDrawWindow = typeof page.CanvasRenderingContext2D.prototype.drawWindow === 'function';
		const infos = await page.app.SiteInfos.fromFrame(url);
		return { hasDrawWindow, title: infos && infos.title, hasPicture: !!(infos && infos.picture) };
	}, address);
	console.log(`# drawWindow for extensions: ${found.hasDrawWindow ? 'yes' : 'no'}; Refresh from a frame: title "${found.title}", `
		+ `${found.hasPicture ? 'a picture' : 'no picture'}`);
}

async function checkToolbarFolder(firefox, site) {
	const address = site + '/toolbar';
	await firefox.run(async (url, root) => {
		const folder = await browser.bookmarks.create({ parentId: 'toolbar_____', title: 'Dial' });
		await browser.bookmarks.create({ parentId: folder.id, url, title: 'Toolbar page' });
		const background = (await browser.runtime.getBackgroundPage()).app;
		const settings = JSON.parse(JSON.stringify(background.settings));
		settings.grid.root = root;
		await browser.runtime.sendMessage({ cmd: QDCommon.Commands.setSettings, settings });
	}, address, '/toolbar/Dial');
	await openDial(firefox);
	const shown = await dialShows(firefox, [address]);
	check('a folder named /toolbar/Dial is the dial\'s folder', shown.length === 1 && shown[0] === address, shown.join(', '));
	return address;
}

async function checkBackup(firefox, address) {
	const found = await firefox.run(async () => {
		const background = (await browser.runtime.getBackgroundPage()).app;
		const data = JSON.parse(JSON.stringify(await background.Backup.export()));
		await background.Backup.import(data);
		return { root: data.settings.grid.root, after: background.settings.grid.root };
	});
	await openDial(firefox);
	const shown = await dialShows(firefox, [address]);
	check('a backup exports and imports again', found.root === '/toolbar/Dial' && found.after === found.root && shown.length === 1,
		`root ${found.root} -> ${found.after}, ${shown.length} tile(s)`);
}

// The last check: the add-on is gone after it
async function checkGoodbye(firefox) {
	await firefox.removeAddon(ADDON_ID);
	let addresses = [];
	const isOpen = () => addresses.some(address => address === GOODBYE_PAGE);
	for (const deadline = Date.now() + WAIT_MS; !isOpen() && Date.now() < deadline; await wait(POLL_MS)) addresses = await firefox.tabAddresses();
	check('removing the add-on opens the goodbye page', isOpen(), addresses.join(', '));
}

async function main() {
	const server = await serve();
	const site = `http://127.0.0.1:${server.address().port}`;
	const { driver, base } = await startDriver();
	let firefox = null;
	try {
		firefox = await openFirefox(base);
		console.log(`# Firefox ${firefox.version}, ${SRC}`);
		await firefox.installAddon(SRC);
		const [stripes, other] = await checkDial(firefox, site);
		await checkFolder(firefox, other);
		await checkCapture(firefox, stripes);
		await reportDrawWindow(firefox, other);
		const toolbarPage = await checkToolbarFolder(firefox, site);
		await checkBackup(firefox, toolbarPage);
		await checkGoodbye(firefox);
	} catch (e) {
		check('the smoke test ran to the end', false, String(e && e.message || e).split('\n')[0]);
	} finally {
		if (firefox) await firefox.close();
		driver.kill();
		server.close();
	}
	const failed = results.filter(passed => !passed).length;
	console.log(`${results.length - failed}/${results.length} checks passed`);
	process.exitCode = failed ? 1 : 0;
}

main();
