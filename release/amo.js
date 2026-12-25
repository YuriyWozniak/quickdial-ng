#!/usr/bin/env node
// Keeps Quick Dial NG's page on addons.mozilla.org (AMO) the same as release/amo-listing.md (English) and
// release/amo-listing/<language>.md (its translations), through the AMO API (v5).
// Versions are submitted by the Release workflow (web-ext sign); this script is for the listing itself.
// The API key comes from AMO_JWT_ISSUER and AMO_JWT_SECRET, or else from the key file of release.js
// (amoKeyFile in release/config.local.json or QDNG_AMO_KEY_FILE). It is used only to sign requests and never printed.
// AMO throttles edits, sometimes for an hour; the script waits as long as AMO asks, at most QDNG_AMO_MAX_WAIT_S
// seconds at a time when that is set (the CI sets it, to finish within the job's time limit).
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');

const SCRIPT = 'node release/amo.js';
const USAGE = `Usage: ${SCRIPT} info                  the listing, its screenshots and the latest versions; what differs
       ${SCRIPT} check                 whether every translation has all the texts; needs no API key (the CI runs it)
       ${SCRIPT} listing               name, summary, description and tags from amo-listing.md, in every language
       ${SCRIPT} captions              the captions of the screenshots on AMO, in every language
       ${SCRIPT} icon                  release/amo-icon.png
       ${SCRIPT} previews [<png>...]   replace screenshots with these files (default: all in amo-listing.md),
                                       in the same place, captions from amo-listing.md
       ${SCRIPT} previews-set          make the screenshots exactly the ones in amo-listing.md, in its order
       ${SCRIPT} compat <version>      keep only Firefox (desktop) in a version's compatibility`;

// ---------- addons.mozilla.org ----------
const API = 'https://addons.mozilla.org/api/v5';
const ADDON = '/addons/addon/quick-dial-ng';
const LOCALE = 'en-US';
const APP_DESKTOP = 'firefox', APP_ANDROID = 'android';
const VERSIONS_SHOWN = 4; // in info
const HTTP_TOO_MANY_REQUESTS = 429;

// ---------- API key and request signing ----------
const ENV_ISSUER = 'AMO_JWT_ISSUER', ENV_SECRET = 'AMO_JWT_SECRET';
const ENV_KEY_FILE = 'QDNG_AMO_KEY_FILE', ENV_OUT_DIR = 'QDNG_OUT_DIR';
const KEY_FILE_ISSUER = 'JWT_ISSUER', KEY_FILE_SECRET = 'JWT_SECRET';
const JWT_HEADER = { alg: 'HS256', typ: 'JWT' }, JWT_HMAC = 'sha256';
const JWT_BACKDATE_S = 30; // issued slightly in the past: a clock ahead of AMO's would make iat invalid
const JWT_LIFETIME_S = 150; // AMO accepts tokens of at most 5 minutes
const AUTH_SCHEME = 'JWT';

// ---------- throttling (AMO limits listing edits) ----------
const THROTTLE_MAX_RETRIES = 20;
const THROTTLE_DEFAULT_WAIT_S = 30; // when AMO doesn't say how long
const THROTTLE_MARGIN_S = 2;
const THROTTLE_WAIT = /available in (\d+) second/;
const ENV_MAX_WAIT = 'QDNG_AMO_MAX_WAIT_S';
const THROTTLE_MAX_WAIT_S = Number(process.env[ENV_MAX_WAIT]) || Infinity; // longest wait for one throttled request
const MS_PER_S = 1000;

// ---------- screenshot captions ----------
// AMO resizes an uploaded screenshot in the background and saves it again when that is done, which drops a caption
// set before then (seen in the 0.7.0 and 0.8.0 runs: every caption set within seconds of its upload was lost). So
// after the uploads the captions are read back from the public listing and set again until AMO shows all of them.
const CAPTION_CHECK_DELAY_S = 30; // before each check: time for AMO to process the pictures
const CAPTION_CHECK_TRIES = 5;

// ---------- files ----------
const CONFIG_FILE = path.join(__dirname, 'config.local.json');
const LISTING_FILE = path.join(__dirname, 'amo-listing.md');
const TRANSLATIONS_DIR = path.join(__dirname, 'amo-listing');
const TRANSLATION_EXT = '.md'; // <language>.md, with the language's code on AMO (uk, es-ES, pt-BR)
const ICON_FILE = path.join(__dirname, 'amo-icon.png');
const DEFAULT_OUT_DIR = path.join(__dirname, 'signed');
const PREVIEW_STATE_FILE = 'amo-previews.json'; // in the output folder
const PREVIEW_SET_STATE_FILE = 'amo-previews-set.json'; // in the output folder
const PNG = 'image/png';

// ---------- amo-listing.md ----------
const SUMMARY_HEADING = '## Summary', DESCRIPTION_HEADING = '## Description';
const CODE_BLOCK = /```[a-z]*\n([\s\S]*?)\n```/; // the first one after a heading
const SCREENSHOT_ROW = /^\| \d+ \| \[`([^`]+)`\]\(([^)]+)\) \| (.+?) \|$/gm; // | 1 | [`file.png`](path) | caption |
const TRANSLATED_CAPTION_ROW = /^\| `([^`]+)` \| (.+?) \|$/gm; // | `file.png` | caption |
const NAME_BLOCK = /^## Name\n[\s\S]*?```\n(.+)\n```/m; // the name on AMO, the same in every language
const TAGS_ROW = /^\| Tags \| (.+?) \|$/m; // | Tags | dark mode, privacy |
const NAME_MAX_LENGTH = 50, SUMMARY_MAX_LENGTH = 250; // AMO's limits

// ---------- checking a translation against the English text ----------
const LINE_KINDS = [['blank', /^$/], ['title', /^\*\*.+\*\*$/], ['list item', /^- /]]; // anything else is a paragraph
const LINK_ADDRESS = /\]\(([^)]*)\)/g;

// ---------- comparing the description (the API returns it rendered as HTML) ----------
const HTML_INLINE_TAG = /<\/?(a|strong|em|code)\b[^>]*>/g; // no space around these: "GitHub</a>."
const HTML_TAG = /<[^>]+>/g;
const HTML_ENTITIES = { '&#39;': "'", '&#x27;': "'", '&quot;': '"', '&gt;': '>', '&lt;': '<', '&amp;': '&' };
const HTML_ENTITY = new RegExp(Object.keys(HTML_ENTITIES).join('|'), 'g');
const MD_LINK = /\[([^\]]*)\]\([^)]*\)/g;
const MD_MARKUP = /\*\*|`|^\s*[->]\s|^\s*\d+\.\s/gm; // bold, code, list items, quotes
const DIFF_CONTEXT_BEFORE = 20, DIFF_CONTEXT_AFTER = 40; // characters shown around a difference

function fail(msg) { console.error('Error: ' + msg); process.exit(1); }

function config() {
	const cfg = fs.existsSync(CONFIG_FILE) ? JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8')) : {};
	const abs = p => p && path.resolve(__dirname, p);
	return {
		keyFile: abs(process.env[ENV_KEY_FILE] || cfg.amoKeyFile),
		outDir: abs(process.env[ENV_OUT_DIR] || cfg.outDir) || DEFAULT_OUT_DIR,
	};
}
const cfg = config();

let keys;
function key() {
	if (keys) return keys;
	if (process.env[ENV_ISSUER] && process.env[ENV_SECRET])
		return keys = { iss: process.env[ENV_ISSUER], secret: process.env[ENV_SECRET] };
	if (!cfg.keyFile || !fs.existsSync(cfg.keyFile))
		fail(`No AMO API key: set ${ENV_ISSUER} and ${ENV_SECRET}, or amoKeyFile in release/config.local.json`);
	const text = fs.readFileSync(cfg.keyFile, 'utf8');
	const get = name => {
		const keyMatch = text.match(new RegExp(`^\\s*${name}\\s*=\\s*(\\S+)`, 'm'));
		if (!keyMatch) fail(`${name} missing in the key file`);
		return keyMatch[1];
	};
	return keys = { iss: get(KEY_FILE_ISSUER), secret: get(KEY_FILE_SECRET) };
}

function jwt() {
	const { iss, secret } = key();
	const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
	const iat = Math.floor(Date.now() / MS_PER_S) - JWT_BACKDATE_S;
	const signed = b64(JWT_HEADER) + '.' + b64({ iss, jti: crypto.randomUUID(), iat, exp: iat + JWT_LIFETIME_S });
	return signed + '.' + crypto.createHmac(JWT_HMAC, secret).update(signed).digest('base64url');
}

const wait = s => new Promise(r => setTimeout(r, s * MS_PER_S));
async function api(method, url, body, tries = 0) {
	const opts = { method, headers: { Authorization: `${AUTH_SCHEME} ${jwt()}` } };
	if (body instanceof FormData) opts.body = body;
	else if (body !== undefined) { opts.headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(body); }
	const response = await fetch(url.startsWith('http') ? url : API + url, opts);
	const text = await response.text();
	let data; try { data = text ? JSON.parse(text) : null; } catch { data = text; }
	if (response.status === HTTP_TOO_MANY_REQUESTS && tries < THROTTLE_MAX_RETRIES) { // wait as long as AMO asks
		const waitSeconds = +((JSON.stringify(data).match(THROTTLE_WAIT) || [])[1] || THROTTLE_DEFAULT_WAIT_S) + THROTTLE_MARGIN_S;
		if (waitSeconds > THROTTLE_MAX_WAIT_S)
			fail(`AMO is throttling edits for ${waitSeconds} s, longer than ${ENV_MAX_WAIT} (${THROTTLE_MAX_WAIT_S} s): run "${SCRIPT} ${process.argv.slice(2).join(' ')}" again later`);
		console.log(`  throttled, waiting ${waitSeconds} s`); await wait(waitSeconds);
		return api(method, url, body, tries + 1);
	}
	if (!response.ok) throw new Error(`${method} ${url} -> ${response.status} ${JSON.stringify(data)}`);
	return data;
}

const blob = (file, type) => new Blob([fs.readFileSync(file)], { type });
const inEnglish = o => o && (o[LOCALE] || Object.values(o)[0]);
// The languages whose text on AMO differs from ours. Both: { <language>: text }
const differingLanguages = (shown, wanted) => Object.keys(wanted).filter(language => (shown || {})[language] !== wanted[language]);
// The screenshots as the public listing shows them now, captions in every language: public, not throttled; the time
// in the query string gets past AMO's cache, which keeps the listing for up to 6 minutes
const listedPreviews = async () => (await (await fetch(`${API}${ADDON}/?at=${Date.now()}`)).json()).previews;
// Sets captions again until the listing shows every one of them, in every language. uploads: [{ name, id, caption }]
async function ensureCaptions(uploads) {
	for (let attempt = 1; ; attempt++) {
		await wait(CAPTION_CHECK_DELAY_S);
		const shownCaptions = new Map((await listedPreviews()).map(preview => [preview.id, preview.caption]));
		const lost = uploads.filter(upload => differingLanguages(shownCaptions.get(upload.id), upload.caption).length);
		if (!lost.length) return;
		if (attempt > CAPTION_CHECK_TRIES) fail(`AMO still shows no caption for ${lost.map(upload => upload.name).join(', ')}`);
		for (const upload of lost) {
			await api('PATCH', `${ADDON}/previews/${upload.id}/`, { caption: upload.caption });
			console.log(new Date().toISOString(), 'caption set again', upload.name, '->', upload.id);
		}
	}
}
// Every language's file: { <language>: its Markdown }, English first
function listings() {
	const read = file => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
	const out = { [LOCALE]: read(LISTING_FILE) };
	for (const name of fs.readdirSync(TRANSLATIONS_DIR).filter(name => name.endsWith(TRANSLATION_EXT)).sort())
		out[path.basename(name, TRANSLATION_EXT)] = read(path.join(TRANSLATIONS_DIR, name));
	return out;
}
// The first code block after a heading, in every language: { <language>: text }, as AMO takes it
function blocks(heading) {
	const out = {};
	for (const [language, markdown] of Object.entries(listings())) {
		const i = markdown.indexOf(heading), found = i >= 0 && markdown.slice(i).match(CODE_BLOCK);
		if (!found) fail(`${language}: no text under "${heading}"`);
		out[language] = found[1];
	}
	return out;
}
// A text that only the English file has: the name or the tags
function englishText(pattern, what) {
	const found = listings()[LOCALE].match(pattern);
	if (!found) fail(`no ${what} in ${path.basename(LISTING_FILE)}`);
	return found[1];
}
const listingNames = () => Object.fromEntries(Object.keys(listings()).map(language => [language, englishText(NAME_BLOCK, 'name')]));
const listingTags = () => englishText(TAGS_ROW, 'tags').split(', ').sort();
// Screenshot file name -> its path and its caption in every language, from the tables of the listing files
function screenshots() {
	const out = {}, { [LOCALE]: english, ...translations } = listings();
	for (const [, name, rel, caption] of english.matchAll(SCREENSHOT_ROW))
		out[name] = { caption: { [LOCALE]: caption }, file: path.resolve(__dirname, rel) };
	for (const [language, markdown] of Object.entries(translations))
		for (const [, name, caption] of markdown.matchAll(TRANSLATED_CAPTION_ROW)) {
			if (!out[name]) fail(`${language}: ${name} isn't a screenshot of ${path.basename(LISTING_FILE)}`);
			out[name].caption[language] = caption;
		}
	return out;
}
// What each line of a description is (title, paragraph, list item, blank), and the addresses it links to
const lineKinds = text => text.split('\n').map(line => (LINE_KINDS.find(([, pattern]) => pattern.test(line)) || ['paragraph'])[0]);
const linkAddresses = text => [...text.matchAll(LINK_ADDRESS)].map(match => match[1]).join(' ');
// What is wrong with the texts: a name or summary too long for AMO, or a translation that lacks something the English has
function listingProblems() {
	const problems = [], descriptions = blocks(DESCRIPTION_HEADING), english = descriptions[LOCALE];
	const name = englishText(NAME_BLOCK, 'name');
	if (name.length > NAME_MAX_LENGTH) problems.push(`the name has ${name.length} characters, AMO takes ${NAME_MAX_LENGTH}`);
	for (const [language, text] of Object.entries(blocks(SUMMARY_HEADING)))
		if (text.length > SUMMARY_MAX_LENGTH) problems.push(`${language}: the summary has ${text.length} characters, AMO takes ${SUMMARY_MAX_LENGTH}`);
	const englishKinds = lineKinds(english);
	for (const [language, text] of Object.entries(descriptions)) {
		const kinds = lineKinds(text);
		const line = Array.from({ length: Math.max(kinds.length, englishKinds.length) }).findIndex((_, i) => kinds[i] !== englishKinds[i]);
		if (line >= 0) problems.push(`${language}: line ${line + 1} of the description is ${kinds[line] || 'missing'}, in English ${englishKinds[line] || 'missing'}`);
		if (linkAddresses(text) !== linkAddresses(english)) problems.push(`${language}: the description's links aren't the English ones`);
	}
	for (const [name, { caption }] of Object.entries(screenshots()))
		for (const language of Object.keys(descriptions)) if (!caption[language]) problems.push(`${language}: no caption for ${name}`);
	return problems;
}
// Before anything is sent to AMO
function checkListing() {
	const problems = listingProblems();
	if (problems.length) fail(`the listing's texts need a correction:\n  ${problems.join('\n  ')}`);
}
const plainText = s => s.replace(HTML_INLINE_TAG, '').replace(HTML_TAG, ' ').replace(HTML_ENTITY, e => HTML_ENTITIES[e]).replace(MD_LINK, '$1')
	.replace(MD_MARKUP, ' ').replace(/\s+/g, ' ').trim();
function difference(shown, wanted) {
	let i = 0;
	while (i < shown.length && shown[i] === wanted[i]) i++;
	if (i >= Math.max(shown.length, wanted.length)) return 'same';
	const around = s => JSON.stringify(s.slice(Math.max(0, i - DIFF_CONTEXT_BEFORE), i + DIFF_CONTEXT_AFTER));
	return `differs at ${i}: ${around(shown)} vs ${around(wanted)}`;
}

// "same in 12 languages", or the first difference in each language that has one
function printDifferences(title, shown, wanted, normalize = text => text) {
	const differences = Object.entries(wanted).map(([language, text]) => [language, difference(normalize((shown || {})[language] || ''), normalize(text))])
		.filter(([, found]) => found !== 'same');
	if (!differences.length) console.log(`${title}: same in ${Object.keys(wanted).length} languages`);
	for (const [language, found] of differences) console.log(`${title} ${language}: ${found}`);
}

const commands = {
	async info() {
		const addon = await api('GET', ADDON + '/');
		const known = Object.values(screenshots());
		console.log({ id: addon.id, status: addon.status, current: addon.current_version && addon.current_version.version, icon: addon.icon_url });
		printDifferences('name', addon.name, listingNames());
		console.log('tags:', difference([...addon.tags].sort().join(', '), listingTags().join(', ')));
		printDifferences('summary', addon.summary, blocks(SUMMARY_HEADING));
		printDifferences('description', addon.description, blocks(DESCRIPTION_HEADING), plainText);
		for (const preview of addon.previews) {
			console.log('screenshot', preview.id, 'pos', preview.position, JSON.stringify(inEnglish(preview.caption)));
			const wanted = known.find(s => inEnglish(s.caption) === inEnglish(preview.caption));
			if (wanted) printDifferences('  caption', preview.caption, wanted.caption);
		}
		const versions = await api('GET', `${ADDON}/versions/?filter=all_with_unlisted&page_size=${VERSIONS_SHOWN}`);
		for (const versionInfo of versions.results) console.log('version', versionInfo.version, versionInfo.channel, versionInfo.file && versionInfo.file.status, Object.keys(versionInfo.compatibility || {}).join('+'));
	},
	async check() {
		checkListing();
		console.log(`OK: the listing has all its texts in ${Object.keys(listings()).length} languages.`);
	},
	async listing() {
		checkListing();
		const result = await api('PATCH', ADDON + '/', { name: listingNames(), tags: listingTags(), summary: blocks(SUMMARY_HEADING), description: blocks(DESCRIPTION_HEADING) });
		for (const language of Object.keys(listings()))
			console.log(`${language}: summary ${(result.summary[language] || '').length} characters, description ${(result.description[language] || '').length}`);
	},
	// Screenshots are matched by their English caption; only the captions that differ are sent
	async captions() {
		checkListing();
		const listed = await listedPreviews(), changed = [];
		for (const [name, { caption }] of Object.entries(screenshots())) {
			const same = listed.filter(p => inEnglish(p.caption) === inEnglish(caption));
			if (same.length !== 1) { console.log('skip', name, `(${same.length} screenshots on AMO have its caption)`); continue; }
			if (!differingLanguages(same[0].caption, caption).length) { console.log('same', name); continue; }
			await api('PATCH', `${ADDON}/previews/${same[0].id}/`, { caption });
			changed.push({ name, id: same[0].id, caption });
			console.log('caption', name, '->', same[0].id);
		}
		if (changed.length) await ensureCaptions(changed);
		console.log('captions done:', changed.length);
	},
	async icon() {
		const form = new FormData(); form.append('icon', blob(ICON_FILE, PNG), path.basename(ICON_FILE));
		const result = await api('PATCH', ADDON + '/', form);
		console.log('icon:', result.icon_url);
	},
	// Each new screenshot goes in the place of the one with the same caption, which is then deleted. Resumable:
	// amo-previews.json in the output folder records a replacement in progress, so a rerun after an interruption
	// (AMO throttles edits, sometimes for an hour) finishes it instead of adding another screenshot.
	async previews(...files) {
		checkListing();
		const known = screenshots();
		if (!files.length) files = Object.values(known).map(s => s.file);
		fs.mkdirSync(cfg.outDir, { recursive: true });
		const stateFile = path.join(cfg.outDir, PREVIEW_STATE_FILE);
		const state = fs.existsSync(stateFile) ? JSON.parse(fs.readFileSync(stateFile, 'utf8')) : {};
		const save = () => fs.writeFileSync(stateFile, JSON.stringify(state, null, 1));
		const replaced = [];
		for (const file of files) {
			const name = path.basename(file), caption = known[name] && known[name].caption;
			if (!caption) { console.log('skip', name, `(no caption in ${path.basename(LISTING_FILE)})`); continue; }
			const same = (await listedPreviews()).filter(p => inEnglish(p.caption) === inEnglish(caption));
			let stored = state[name];
			if (!stored) {
				if (same.length !== 1) { console.log('skip', name, `(${same.length} screenshots on AMO have its caption)`); continue; }
				const form = new FormData(); form.append('image', blob(file, PNG), name); form.append('position', String(same[0].position));
				const created = await api('POST', ADDON + '/previews/', form);
				stored = state[name] = { id: created.id, position: same[0].position, captioned: false }; save();
			}
			if (!stored.captioned) {
				await api('PATCH', `${ADDON}/previews/${stored.id}/`, { caption, position: stored.position });
				stored.captioned = true; save();
			}
			for (const old of same.filter(p => p.id !== stored.id)) await api('DELETE', `${ADDON}/previews/${old.id}/`);
			delete state[name]; save(); // finished: the next run replaces it again
			replaced.push({ name, id: stored.id, caption });
			console.log(new Date().toISOString(), 'replaced', name, '->', stored.id, 'pos', stored.position);
		}
		if (replaced.length) await ensureCaptions(replaced);
		if (!Object.keys(state).length) fs.rmSync(stateFile, { force: true });
		console.log('screenshots done');
	},
	// Makes AMO's screenshots exactly the ones in amo-listing.md, in its order: uploads each with its caption and
	// position, then deletes every other screenshot. For a new set, when previews can't match old captions.
	// Resumable: amo-previews-set.json in the output folder records what is uploaded, so a rerun after an
	// interruption (AMO throttles edits) goes on instead of uploading the same picture twice.
	async 'previews-set'() {
		checkListing();
		const wanted = Object.entries(screenshots()); // [name, { caption, file }], in the order of the table
		if (!wanted.length) fail(`no screenshots in ${path.basename(LISTING_FILE)}`);
		for (const [name, { file }] of wanted) if (!fs.existsSync(file)) fail(`${name} not found: ${file}`);
		fs.mkdirSync(cfg.outDir, { recursive: true });
		const stateFile = path.join(cfg.outDir, PREVIEW_SET_STATE_FILE);
		const state = fs.existsSync(stateFile) ? JSON.parse(fs.readFileSync(stateFile, 'utf8')) : { uploaded: {} };
		const save = () => fs.writeFileSync(stateFile, JSON.stringify(state, null, 1));
		for (const [index, [name, { caption, file }]] of wanted.entries()) {
			const position = index + 1;
			let stored = state.uploaded[name];
			if (!stored) {
				const form = new FormData(); form.append('image', blob(file, PNG), name); form.append('position', String(position));
				stored = state.uploaded[name] = { id: (await api('POST', ADDON + '/previews/', form)).id, captioned: false }; save();
			}
			if (!stored.captioned) {
				await api('PATCH', `${ADDON}/previews/${stored.id}/`, { caption, position });
				stored.captioned = true; save();
			}
			console.log(new Date().toISOString(), 'uploaded', name, '->', stored.id, 'pos', position);
		}
		await ensureCaptions(wanted.map(([name, { caption }]) => ({ name, id: state.uploaded[name].id, caption })));
		const keep = new Set(Object.values(state.uploaded).map(s => s.id));
		for (const preview of (await api('GET', `${ADDON}/?lang=${LOCALE}`)).previews) {
			if (keep.has(preview.id)) continue;
			await api('DELETE', `${ADDON}/previews/${preview.id}/`);
			console.log(new Date().toISOString(), 'deleted', preview.id, JSON.stringify(inEnglish(preview.caption)));
		}
		fs.rmSync(stateFile, { force: true });
		console.log('screenshots done:', wanted.length);
	},
	// Quick Dial NG is for Firefox on the desktop only: takes Firefox for Android off a version if AMO added it.
	// Does nothing when it's already desktop only. AMO refuses when the version's manifest has gecko_android
	// (0.4.1 to 0.7.0): what the manifest sets can't be changed on AMO.
	async compat(version) {
		if (!version) fail(`Usage: ${SCRIPT} compat <version>`);
		const versionInfo = await api('GET', `${ADDON}/versions/${version}/`);
		console.log('before', JSON.stringify(versionInfo.compatibility));
		if (!versionInfo.compatibility[APP_ANDROID]) { console.log('already Firefox (desktop) only'); return; }
		const result = await api('PATCH', `${ADDON}/versions/${versionInfo.id}/`, { compatibility: { [APP_DESKTOP]: versionInfo.compatibility[APP_DESKTOP] } });
		console.log('after', JSON.stringify(result.compatibility));
		if (result.compatibility[APP_ANDROID]) fail(`AMO still lists ${APP_ANDROID} for ${version}`);
	},
};

const [cmd, ...args] = process.argv.slice(2);
if (!commands[cmd]) { console.log(USAGE); process.exit(cmd ? 1 : 0); }
commands[cmd](...args).catch(e => fail(e.message));
