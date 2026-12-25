#!/usr/bin/env node
// Makes the pictures for the Chrome Web Store (see README.md in this folder) from the Chrome build in a real Chrome:
// the invented sites, layouts and looks of make-screenshots.js, imported as a backup. No browser window is drawn
// around them: the store wants the page itself, edge to edge.
//
// Usage, from the test folder:  node screenshots/chrome-store.js [--out <folder>]
// CHROME_BIN: Chrome for Testing or another Chromium to use in place of Playwright's.
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const { chromium } = require('playwright');
const { build } = require('../../release/build-chrome.js');
const { LAYOUTS, BUILTIN_STYLES, BACKGROUND_COVER, ImageMode, buildTree, renderPictures } = require('./make-screenshots.js');

const ROOT = path.resolve(__dirname, '..', '..');
const args = process.argv.slice(2);
const OUT = path.resolve(args.includes('--out') ? args[args.indexOf('--out') + 1] : path.join(ROOT, 'screenshots', 'chrome'));
const SIZE = { width: 1280, height: 800 }; // the store's size for screenshots
const PROMO_SIZE = { width: 440, height: 280 };
const START_WAIT = 1500, DRAW_WAIT = 1200, HOVER_WAIT = 500;
const FOLDER_ID = 'folder';
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

// The layout as a backup of the extension: its tree with the pictures beside it, by tile id
function backupOf(layout, pictures) {
	const images = {}, takePictures = nodes => nodes.map(({ image, children, ...node }) => {
		if (image) images[node.id] = image;
		return { ...node, ...(image && { image: '1' }), ...(children && { children: takePictures(children) }) };
	});
	const children = takePictures(buildTree(layout.cells, layout.columns, FOLDER_ID, pictures).nodes);
	return { node: { id: FOLDER_ID, type: 1, title: 'Quick Dial', children }, images };
}

// A Chrome of its own with the build, showing the layout in a built-in theme over a wallpaper (a pictures key)
async function openDial(extensionDir, workDir, colorScheme, layout, { theme, wallpaper }, pictures) {
	const context = await chromium.launchPersistentContext(fs.mkdtempSync(path.join(workDir, 'profile-')), {
		headless: true, channel: process.env.CHROME_BIN ? undefined : 'chromium', executablePath: process.env.CHROME_BIN, viewport: SIZE, colorScheme,
		args: ['--no-sandbox', '--lang=en-US', `--disable-extensions-except=${extensionDir}`, `--load-extension=${extensionDir}`], ignoreDefaultArgs: ['--disable-extensions'] });
	const worker = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
	const base = worker.url().replace(/worker\.js$/, '');
	await wait(START_WAIT);
	const page = await context.newPage();
	await page.goto(base + 'html/settings.html');
	await page.evaluate(async ({ backup, grid, style, image, cover }) => {
		const data = { ...await QDClient.exportData(), ...backup };
		Object.assign(data.settings.grid, grid);
		QDThemes.apply(data.settings, style);
		data.settings.backgroundImage = image;
		data.settings.backgroundMode = cover;
		await QDClient.importData(data);
	}, { backup: backupOf(layout, pictures), style: BUILTIN_STYLES[theme], image: pictures[wallpaper], cover: BACKGROUND_COVER,
		grid: { rows: layout.rows, columns: layout.columns, ratioX: layout.ratioX, ratioY: layout.ratioY, folderIconMode: layout.ratioX === layout.ratioY ? ImageMode.fit : ImageMode.stretch } });
	return {
		context, page,
		show: async address => { await page.goto(base + address); await wait(DRAW_WAIT); },
		hover: async title => { await page.locator('table.qd-grid a', { hasText: title }).first().hover(); await wait(HOVER_WAIT); },
		shot: name => save(page, name)
	};
}

async function save(page, name) {
	await page.screenshot({ path: path.join(OUT, name + '.png') });
	console.log('saved', name + '.png');
}

// The small promotional tile: the logo, the name and what it is
async function makePromo(browser) {
	const logo = fs.readFileSync(path.join(ROOT, 'release', 'amo-icon.svg')).toString('base64');
	const page = await browser.newPage({ viewport: PROMO_SIZE });
	await page.setContent(`<body style="margin:0;height:100vh;display:grid;place-content:center;justify-items:center;gap:14px;background:#0c3b2a;color:#e9fff4;font-family:'Segoe UI',system-ui,sans-serif">
		<img src="data:image/svg+xml;base64,${logo}" width="104" height="104" alt=""><div style="font-size:38px;font-weight:600">Quick Dial NG</div>
		<div style="font-size:19px;color:#9fe9c6">Your bookmarks on every new tab</div></body>`);
	await save(page, 'promo-small');
	await page.close();
}

async function main() {
	const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'qdng-store-')), extensionDir = path.join(workDir, 'extension');
	fs.mkdirSync(OUT, { recursive: true });
	const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN });
	try {
		build(extensionDir);
		const pictures = await renderPictures(browser);
		const open = (colorScheme, layout, look) => openDial(extensionDir, workDir, colorScheme, LAYOUTS[layout], look, pictures);
		const sunset = { theme: 'dusk', wallpaper: 'dusk' };

		let dial = await open('light', 'speedDial', sunset);
		await dial.show('dial.html'); await dial.hover('Photos'); await dial.shot('1-dial-dusk');
		await dial.context.close();

		dial = await open('dark', 'desktop', { theme: 'desktop', wallpaper: 'night' });
		await dial.show('dial.html'); await dial.hover('Photos'); await dial.shot('2-dial-desktop');
		await dial.context.close();

		dial = await open('dark', 'groups', sunset);
		await dial.show('dial.html'); await dial.hover('Streamly'); await dial.shot('3-dial-groups');
		await dial.show('html/settings.html?tab=themes'); await dial.shot('4-settings-themes');
		await dial.show('html/settings.html?tab=tiles'); await dial.shot('5-settings-tiles');
		await dial.context.close();

		await makePromo(browser);
	} finally {
		await browser.close();
		fs.rmSync(workDir, { recursive: true, force: true });
	}
}
main().catch(e => { console.error(e); process.exitCode = 1; });
