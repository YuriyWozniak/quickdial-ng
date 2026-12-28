// The Chrome build (release/build-chrome.js): what it takes from src/ and what chrome/ replaces.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { build } = require('../../release/build-chrome.js');
const { loadBackground } = require('./load');

const ROOT = path.join(__dirname, '..', '..');
const DESCRIPTION_MAX = 132, NAME_MAX = 75; // the Chrome Web Store's limits
const FIREFOX_STEPS = /^backupStep\d$/; // for Firefox's debugging page: not shown in Chrome
// Where app.Platform is: Firefox's among the background scripts, and Chrome's own in its place
const FIREFOX_PLATFORM = 'js/background/platform.js', CHROME_PLATFORM = 'js/background.js';
const readJson = (...file) => JSON.parse(fs.readFileSync(path.join(...file), 'utf8'));
const markup = message => (message.match(/<\/?\w+>/g) || []).filter(tag => tag !== '</code>').join('');

test('the Chrome build', async suite => {
	const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'qdng-build-')), outDir = path.join(workDir, 'extension');
	suite.after(() => fs.rmSync(workDir, { recursive: true, force: true }));
	build(outDir);
	const source = readJson(ROOT, 'src', 'manifest.json'), manifest = readJson(outDir, 'manifest.json');

	await suite.test('is Manifest V3 with the version of src/, and names only files it has', () => {
		assert.deepEqual([manifest.manifest_version, manifest.version], [3, source.version]);
		assert.ok(!('browser_specific_settings' in manifest) && !('browser_action' in manifest));
		const worker = fs.readFileSync(path.join(outDir, manifest.background.service_worker), 'utf8');
		const scripts = [...worker.matchAll(/'\/(js\/[^']+)'/g)].map(match => match[1]);
		assert.deepEqual(source.background.scripts.filter(script => !scripts.includes(script)), [FIREFOX_PLATFORM], 'every background script of Firefox but its app.Platform');
		assert.ok(scripts.includes(CHROME_PLATFORM));
		const files = [...scripts, ...Object.values(manifest.icons), ...Object.values(manifest.action.default_icon), manifest.options_ui.page, manifest.chrome_url_overrides.newtab];
		assert.deepEqual(files.filter(file => !fs.existsSync(path.join(outDir, file))), []);
	});
	await suite.test('has the store\'s name, which begins with the extension\'s own', () => {
		const ownName = readJson(ROOT, 'src', '_locales', 'en', 'messages.json').extensionName.message;
		assert.ok(manifest.name.startsWith(ownName) && manifest.name.length <= NAME_MAX, manifest.name);
	});
	await suite.test('has an app.Platform with the members of Firefox\'s, each of the same kind', () => {
		const members = platform => Object.keys(platform).sort().map(name => name + ': ' + (Array.isArray(platform[name]) ? 'array' : typeof platform[name]));
		const firefox = loadBackground().app.Platform, chrome = loadBackground(path.join('..', 'chrome', CHROME_PLATFORM)).app.Platform;
		assert.ok(Object.keys(firefox).length > 0);
		assert.deepEqual(members(chrome), members(firefox));
	});
	await suite.test('speaks of Chrome in every language', () => {
		const texts = readJson(ROOT, 'chrome', 'texts.json');
		assert.deepEqual(Object.keys(texts).sort(), fs.readdirSync(path.join(ROOT, 'src', '_locales')).sort());
		for (const [language, changes] of Object.entries(texts)) {
			assert.deepEqual(Object.keys(changes), Object.keys(texts.en), language);
			for (const key in changes) assert.equal(markup(changes[key]), markup(texts.en[key]), `${language}: ${key} markup`);
			const messages = readJson(outDir, '_locales', language === 'he_IL' ? 'he' : language, 'messages.json');
			assert.ok(messages.extensionDescription.message.length <= DESCRIPTION_MAX, `${language}: description`);
			assert.deepEqual(Object.keys(messages).filter(key => /Firefox/.test(messages[key].message) && !FIREFOX_STEPS.test(key)), [], `${language}: Firefox`);
		}
	});
	await suite.test('has the store description in every language, with the same paragraphs, lists and links', () => {
		const folder = path.join(ROOT, 'chrome', 'store-listing'), languages = fs.readdirSync(path.join(outDir, '_locales')).sort();
		assert.deepEqual(fs.readdirSync(folder).sort(), languages.map(language => language + '.txt'));
		const shape = text => text.split('\n').map(line => [line && (line.startsWith('- ') ? 'item' : 'text'), ...(line.match(/https:\/\/[^\s)]+/g) || [])]);
		const english = shape(fs.readFileSync(path.join(folder, 'en.txt'), 'utf8'));
		for (const language of languages) {
			const text = fs.readFileSync(path.join(folder, language + '.txt'), 'utf8');
			assert.deepEqual(shape(text), english, language);
			assert.ok(!/\*\*|\]\(/.test(text), `${language}: Markdown, which the store shows as it is`);
		}
	});
	await suite.test('refuses a folder with something else in it', () => {
		fs.writeFileSync(path.join(workDir, 'notes.txt'), '');
		assert.throws(() => build(workDir), /not empty/);
		build(outDir); // over an earlier build
	});
});
