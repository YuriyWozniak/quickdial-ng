#!/usr/bin/env node
// Makes the pictures for the Chrome Web Store (see README.md in this folder) from the Chrome build in a real Chrome:
// the invented sites, layouts and looks of make-screenshots.js, imported as a backup. No browser window is drawn
// around them: the store wants the page itself, edge to edge. Each picture has a band above the page that says in a
// few words what it shows, for somebody who looks at the store's page for three seconds.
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
const CAPTION_HEIGHT = 80; // the band above the page
const PAGE_SIZE = { width: SIZE.width, height: SIZE.height - CAPTION_HEIGHT };
const PROMO_SIZE = { width: 440, height: 280 }, MARQUEE_SIZE = { width: 1400, height: 560 }, MARQUEE_DIAL_WIDTH = 900; // the dial runs off its right edge
const START_WAIT = 1500, DRAW_WAIT = 1200, HOVER_WAIT = 500, ICONS_WAIT = 4000;
// The colours and type of the store's promo pictures, the website's own
const BRAND = { page: '#0c3b2a', text: '#e9fff4', soft: '#9fe9c6', font: "'Segoe UI',Inter,system-ui,sans-serif" };
const LOGO = 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(ROOT, 'release', 'amo-icon.svg')).toString('base64');
// What the band above each picture says. The store shows the pictures at half their size, so it is one large line.
const CAPTIONS = {
	'1-dial-dusk': 'Your bookmarks on every new tab',
	'2-dial-desktop': 'Or a desktop with icons',
	'3-dial-groups': 'Groups, gaps and folders, the way you sort them',
	'4-settings-themes': 'Seven themes, or make your own',
	'5-properties-icons': 'A screenshot, an icon or your own picture on every tile'
};
const FOLDER_ID = 'folder';
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

// The layout as a backup of the extension: its tree with the pictures beside it, by tile id
function backupOf(layout, pictures) {
	const images = {}, takePictures = tiles => tiles.map(({ image, children, ...tile }) => {
		if (image) images[tile.id] = image;
		return { ...tile, ...(image && { image: '1' }), ...(children && { children: takePictures(children) }) };
	});
	const children = takePictures(buildTree(layout.cells, layout.columns, FOLDER_ID, pictures).tiles);
	return { node: { id: FOLDER_ID, type: 1, title: 'Quick Dial', children }, images };
}

// A Chrome of its own with the build, showing the layout in a built-in theme over a wallpaper (a pictures key)
async function openDial(browser, extensionDir, workDir, colorScheme, layout, { theme, wallpaper }, pictures) {
	const context = await chromium.launchPersistentContext(fs.mkdtempSync(path.join(workDir, 'profile-')), {
		headless: true, channel: process.env.CHROME_BIN ? undefined : 'chromium', executablePath: process.env.CHROME_BIN, viewport: PAGE_SIZE, colorScheme,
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
		// Properties of the tile with this title: the frame of the window that opens over the dial
		openProperties: async title => {
			await page.evaluate(wanted => dialPage.editProperties([...document.querySelectorAll('.qd-grid a')].find(link => link.tile && link.tile.title === wanted)), title);
			await wait(DRAW_WAIT);
			return page.frames().find(frame => frame.url().includes('properties.html'));
		},
		shot: async name => withCaption(browser, await page.screenshot(), name)
	};
}

async function save(page, name) {
	await page.screenshot({ path: path.join(OUT, name + '.png') });
	console.log('saved', name + '.png');
}

// The picture of a page under its band: the logo and the caption, in the promo pictures' colours
async function withCaption(browser, capture, name) {
	const page = await browser.newPage({ viewport: SIZE });
	await page.setContent(`<body style="margin:0;background:${BRAND.page};color:${BRAND.text};font-family:${BRAND.font}">
		<div style="height:${CAPTION_HEIGHT}px;box-sizing:border-box;display:flex;align-items:center;gap:18px;padding:0 32px">
			<img src="${LOGO}" width="48" height="48" alt=""><div style="font-size:36px;font-weight:600">${CAPTIONS[name]}</div>
		</div><img src="data:image/png;base64,${capture.toString('base64')}" width="${PAGE_SIZE.width}" height="${PAGE_SIZE.height}" style="display:block" alt=""></body>`);
	await save(page, name);
	await page.close();
}

// The small promotional tile: the logo, the name and what it is
async function makePromo(browser) {
	const page = await browser.newPage({ viewport: PROMO_SIZE });
	await page.setContent(`<body style="margin:0;height:100vh;display:grid;place-content:center;justify-items:center;gap:14px;background:${BRAND.page};color:${BRAND.text};font-family:${BRAND.font}">
		<img src="${LOGO}" width="104" height="104" alt=""><div style="font-size:38px;font-weight:600">Quick Dial NG</div>
		<div style="font-size:19px;color:${BRAND.soft}">Your bookmarks on every new tab</div></body>`);
	await save(page, 'promo-small');
	await page.close();
}

// The wide picture the store shows if it features the extension on its front page: the same words beside the dial
async function makeMarquee(browser, dial) {
	const page = await browser.newPage({ viewport: MARQUEE_SIZE });
	await page.setContent(`<body style="margin:0;height:100vh;overflow:hidden;display:grid;grid-template-columns:500px 1fr;align-items:center;background:${BRAND.page};color:${BRAND.text};font-family:${BRAND.font}">
		<div style="padding-left:72px"><img src="${LOGO}" width="96" height="96" alt="">
			<div style="font-size:54px;font-weight:600;line-height:1.1;margin:22px 0 14px">Quick Dial NG</div>
			<div style="font-size:25px;line-height:1.35;color:${BRAND.soft}">Your bookmarks<br>on every new tab</div></div>
		<img src="data:image/png;base64,${dial.toString('base64')}" width="${MARQUEE_DIAL_WIDTH}" alt="" style="display:block;margin-left:28px;border-radius:14px;box-shadow:0 18px 60px rgba(0,0,0,.45)"></body>`);
	await save(page, 'promo-marquee');
	await page.close();
}

async function main() {
	const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'qdng-store-')), extensionDir = path.join(workDir, 'extension');
	fs.mkdirSync(OUT, { recursive: true });
	const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN });
	try {
		build(extensionDir);
		const pictures = await renderPictures(browser);
		const open = (colorScheme, layout, look) => openDial(browser, extensionDir, workDir, colorScheme, LAYOUTS[layout], look, pictures);
		const sunset = { theme: 'dusk', wallpaper: 'dusk' }, night = { theme: 'desktop', wallpaper: 'night' };

		let dial = await open('light', 'speedDial', sunset);
		await dial.show('dial.html'); await dial.hover('Photos'); await dial.shot('1-dial-dusk');
		const duskDial = await dial.page.screenshot();
		await dial.show('html/settings.html?tab=themes'); await dial.shot('4-settings-themes');
		await dial.context.close();

		dial = await open('dark', 'desktopNear', night);
		await dial.show('dial.html'); await dial.hover('Photos'); await dial.shot('2-dial-desktop');
		const popup = await dial.openProperties('Photos');
		await popup.click('#SourceIconOption'); await popup.click('#IconSetDownload'); await wait(ICONS_WAIT);
		await popup.fill('#IconSearch', 'photo'); await wait(DRAW_WAIT);
		await popup.click('#IconGrid button[title="aperture"]'); await wait(HOVER_WAIT); await dial.shot('5-properties-icons');
		await dial.context.close();

		dial = await open('dark', 'groups', sunset);
		await dial.show('dial.html'); await dial.hover('Streamly'); await dial.shot('3-dial-groups');
		await dial.context.close();

		await makePromo(browser);
		await makeMarquee(browser, duskDial);
	} finally {
		await browser.close();
		fs.rmSync(workDir, { recursive: true, force: true });
	}
}
main().catch(e => { console.error(e); process.exitCode = 1; });
