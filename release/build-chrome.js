#!/usr/bin/env node
// Builds the extension for Chrome: src/ with what chrome/ replaces and adds. See ../chrome/README.md.
//
//   node release/build-chrome.js <output folder> [--zip <file.zip>]
//
// The folder is emptied first when it holds an earlier build. --zip also packs it for the Chrome Web Store (with web-ext:
// run npm ci in release/ once).
'use strict';
const fs = require('fs'), path = require('path');
const { spawnSync } = require('child_process');
const { webExtBin } = require('./lint.js');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'src'), CHROME = path.join(ROOT, 'chrome');
const MANIFEST = 'manifest.json', MAIN_SCRIPT = 'js/background/main.js', PLATFORM_SCRIPT = 'js/background/platform.js';
const FIREFOX_ONLY = ['img/icon-light.svg', 'img/icon-dark.svg']; // the toolbar icons of theme_icons
// Chrome's names for the language folders that Firefox and QDCommon.LANGUAGES name otherwise (app.Platform.languageFolder)
const CHROME_LOCALES = { he: 'he_IL' };
// Scripts that chrome/js adds to a page, before the page's own script named first
const PAGE_SCRIPTS = {
	'dial.html': { before: 'js/dial.js', scripts: ['js/browserlinks.js', 'js/startpages.js', 'js/welcome.js'] },
	'html/settings.html': { before: 'js/settings.js', scripts: ['js/startpages.js', 'js/settingschrome.js'] }
};
const LOGO = path.join(ROOT, 'release', 'amo-icon.svg'); // the welcome's (js/welcome.js); the icons of chrome/img are made from it too
const ZIP_FLAG = '--zip';
const CHROME_ONLY_TEXT = /^chrome[A-Z]/; // the keys of chrome/texts.json that src/ doesn't have

const readJson = file => JSON.parse(fs.readFileSync(file, 'utf8'));

// src/manifest.json with the keys of chrome/manifest.json in place of its own; null takes a key out
function buildManifest() {
	const manifest = { ...readJson(path.join(SRC, MANIFEST)), ...readJson(path.join(CHROME, MANIFEST)) };
	return Object.fromEntries(Object.entries(manifest).filter(([, value]) => value !== null));
}

// The service worker: Firefox's background scripts in their order, between Chrome's two. Firefox's app.Platform is left
// out: Chrome's own is in js/background.js.
function buildWorker() {
	const shared = readJson(path.join(SRC, MANIFEST)).background.scripts.filter(script => script !== MAIN_SCRIPT && script !== PLATFORM_SCRIPT);
	const scripts = ['js/api.js', ...shared, 'js/background.js', MAIN_SCRIPT];
	return `// Quick Dial NG for Chrome — the service worker (made by release/build-chrome.js)\nimportScripts(${scripts.map(script => `\n\t'/${script}'`).join(',')}\n);\n`;
}

// Chrome's own texts (chrome/texts.json) in place of those that speak of Firefox. The dial's menu has no "Import from
// Quick Dial" there (its steps need Firefox): the item opens the same section by its name.
function applyTexts(outDir) {
	const texts = readJson(path.join(CHROME, 'texts.json'));
	for (const [language, changes] of Object.entries(texts)) {
		const file = path.join(outDir, '_locales', language, 'messages.json'), messages = readJson(file);
		for (const [key, message] of Object.entries(changes)) {
			if (!messages[key] && !CHROME_ONLY_TEXT.test(key)) throw new Error(`chrome/texts.json: ${language} has no text ${key}`);
			messages[key] = { message };
		}
		messages.menuImportQuickDial = { message: messages.settingsTabBackup.message + '…' };
		fs.writeFileSync(file, JSON.stringify(messages, null, '\t') + '\n');
	}
	for (const [chromeName, folder] of Object.entries(CHROME_LOCALES))
		fs.renameSync(path.join(outDir, '_locales', folder), path.join(outDir, '_locales', chromeName));
}

function addPageScripts(outDir) {
	for (const [page, { before, scripts }] of Object.entries(PAGE_SCRIPTS)) {
		const file = path.join(outDir, page), html = fs.readFileSync(file, 'utf8');
		const tag = new RegExp(`<script type="text/javascript" src="/?${before}"></script>`);
		if (!tag.test(html)) throw new Error(`${page}: no script ${before}`);
		fs.writeFileSync(file, html.replace(tag, found => scripts.map(script => `<script type="text/javascript" src="/${script}"></script>`).join('') + found));
	}
}

function build(outDir) {
	const isEarlierBuild = fs.existsSync(path.join(outDir, 'worker.js'));
	if (fs.existsSync(outDir) && fs.readdirSync(outDir).length && !isEarlierBuild) throw new Error(`${outDir} is not empty and holds no earlier build`);
	fs.rmSync(outDir, { recursive: true, force: true });
	fs.cpSync(SRC, outDir, { recursive: true });
	for (const file of FIREFOX_ONLY) fs.rmSync(path.join(outDir, file));
	for (const folder of ['js', 'html', 'css', 'img']) fs.cpSync(path.join(CHROME, folder), path.join(outDir, folder), { recursive: true });
	fs.copyFileSync(LOGO, path.join(outDir, 'img', 'logo.svg'));
	fs.writeFileSync(path.join(outDir, MANIFEST), JSON.stringify(buildManifest(), null, '\t') + '\n');
	fs.writeFileSync(path.join(outDir, 'worker.js'), buildWorker());
	applyTexts(outDir);
	addPageScripts(outDir);
}

// The package to upload to the store: the build with its manifest at the top of the zip
function pack(buildDir, zipPath) {
	const result = spawnSync(process.execPath, [webExtBin(__dirname), 'build', '--source-dir', buildDir,
		'--artifacts-dir', path.dirname(zipPath), '--filename', path.basename(zipPath), '--overwrite-dest'], { stdio: ['ignore', 'ignore', 'inherit'] });
	if (result.status !== 0) throw new Error(`web-ext build failed (exit ${result.status})`);
}

module.exports = { build };
if (require.main === module) {
	const args = process.argv.slice(2), zipAt = args.indexOf(ZIP_FLAG);
	const [, zipPath] = zipAt < 0 ? [] : args.splice(zipAt, 2);
	if (args.length != 1 || (zipAt >= 0 && !zipPath)) { console.error(`Usage: node release/build-chrome.js <output folder> [${ZIP_FLAG} <file.zip>]`); process.exit(2); }
	const outDir = path.resolve(args[0]);
	build(outDir);
	console.log('Chrome build: ' + outDir);
	if (zipPath) {
		pack(outDir, path.resolve(zipPath));
		console.log('Store package: ' + path.resolve(zipPath));
	}
}
