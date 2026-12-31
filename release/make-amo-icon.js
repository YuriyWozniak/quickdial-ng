#!/usr/bin/env node
// Renders src/img/logo.svg (the website's logo, a copy of qdng.srv.if.ua's favicon.svg) to release/amo-icon.png,
// 128x128 with a transparent background, for the "Add-on icon" on addons.mozilla.org (AMO accepts only PNG or JPG there).
// The extension's own src/img/icon.svg is monochrome and fades into AMO's dark theme, so the listing uses the logo.
// Usage, from the test folder (it reuses the tests' Playwright): node ../release/make-amo-icon.js
'use strict';
const fs = require('fs'), path = require('path');
const { chromium } = require(require.resolve('playwright', { paths: [path.join(__dirname, '..', 'test'), process.cwd()] }));

const ICON_SIZE = 128;

(async () => {
	const svg = fs.readFileSync(path.join(__dirname, '..', 'src', 'img', 'logo.svg'), 'utf8');
	const out = path.join(__dirname, 'amo-icon.png');
	const browser = await chromium.launch();
	const page = await browser.newPage({ viewport: { width: ICON_SIZE, height: ICON_SIZE }, deviceScaleFactor: 1, colorScheme: 'light' });
	await page.setContent(`<html><body style="margin:0;background:transparent">
		<img src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}" width="${ICON_SIZE}" height="${ICON_SIZE}" style="display:block"></body></html>`);
	await page.waitForFunction(() => document.images[0].complete);
	await page.screenshot({ path: out, omitBackground: true });
	await browser.close();
	console.log('Saved ' + out);
})();
