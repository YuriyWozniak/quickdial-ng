#!/usr/bin/env node
// Builds the extension for Chrome: src/ with what chrome/ replaces and adds. See ../chrome/README.md.
//
//   node release/build-chrome.js <output folder>     the folder is emptied first when it holds an earlier build
'use strict';
const fs = require('fs'), path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'src'), CHROME = path.join(ROOT, 'chrome');
const MANIFEST = 'manifest.json', MAIN_SCRIPT = 'js/background/main.js';
const FIREFOX_ONLY = ['img/icon-light.svg', 'img/icon-dark.svg']; // the toolbar icons of theme_icons
// Chrome's name for a language folder that is not the one Firefox and QDCommon.LANGUAGES use: the folder is there twice,
// under the first name for Chrome itself and under the second for the Language setting
const CHROME_LOCALES = { he: 'he_IL' };
// Scripts that chrome/js adds to a page, before the page's own script named first
const PAGE_SCRIPTS = {
	'dial.html': { before: 'js/dial.js', scripts: ['js/browserlinks.js', 'js/startpages.js', 'js/welcome.js'] },
	'html/settings.html': { before: 'js/settings.js', scripts: ['js/startpages.js', 'js/settingschrome.js'] }
};
const CHROME_ONLY_TEXT = /^chrome[A-Z]/; // the keys of chrome/texts.json that src/ doesn't have

const readJson = file => JSON.parse(fs.readFileSync(file, 'utf8'));

// src/manifest.json with the keys of chrome/manifest.json in place of its own; null takes a key out
function buildManifest() {
	const manifest = { ...readJson(path.join(SRC, MANIFEST)), ...readJson(path.join(CHROME, MANIFEST)) };
	return Object.fromEntries(Object.entries(manifest).filter(([, value]) => value !== null));
}

// The service worker: Firefox's background scripts in their order, between Chrome's two
function buildWorker() {
	const shared = readJson(path.join(SRC, MANIFEST)).background.scripts.filter(script => script !== MAIN_SCRIPT);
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
		fs.cpSync(path.join(outDir, '_locales', folder), path.join(outDir, '_locales', chromeName), { recursive: true });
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
	for (const folder of ['js', 'html', 'img']) fs.cpSync(path.join(CHROME, folder), path.join(outDir, folder), { recursive: true });
	fs.writeFileSync(path.join(outDir, MANIFEST), JSON.stringify(buildManifest(), null, '\t') + '\n');
	fs.writeFileSync(path.join(outDir, 'worker.js'), buildWorker());
	applyTexts(outDir);
	addPageScripts(outDir);
}

module.exports = { build };
if (require.main === module) {
	const [outDir] = process.argv.slice(2);
	if (!outDir) { console.error('Usage: node release/build-chrome.js <output folder>'); process.exit(2); }
	build(path.resolve(outDir));
	console.log('Chrome build: ' + path.resolve(outDir));
}
