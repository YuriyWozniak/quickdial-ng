#!/usr/bin/env node
// Lints Quick Dial NG with web-ext lint: any error or warning stops it, except the warnings in ALLOWED_WARNINGS.
// release.js lints what it signs with it, and the CI lints src/ with it, so both apply the same rules.
// Usage: node release/lint.js <source folder> [--self-hosted]
'use strict';
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

// None at the moment. (Up to Firefox 140 as the minimum, the linter warned that data_collection_permissions needs
// 142 on Android, KEY_FIREFOX_ANDROID_UNSUPPORTED_BY_MIN_VERSION; the minimum is 153 now.)
const ALLOWED_WARNINGS = new Set([]);
const SELF_HOSTED = '--self-hosted';
const LINT_OUTPUT_LIMIT = 64 << 20; // bytes of web-ext's JSON report

function fail(msg) { console.error('Error: ' + msg); process.exit(1); }

// The web-ext command of node_modules/web-ext, found from dir upwards the way Node does
// (require.resolve can't: web-ext doesn't export package.json)
function webExtBin(dir) {
	let pkgJson = null;
	for (let folder = path.resolve(dir); !pkgJson; folder = path.dirname(folder)) {
		const candidate = path.join(folder, 'node_modules', 'web-ext', 'package.json');
		if (fs.existsSync(candidate)) pkgJson = candidate;
		else if (path.dirname(folder) === folder) fail(`web-ext not found from ${dir}. Run "npm ci" in the release folder or set webExtDir.`);
	}
	const pkg = JSON.parse(fs.readFileSync(pkgJson, 'utf8'));
	const bin = typeof pkg.bin === 'string' ? pkg.bin : pkg.bin['web-ext'];
	return path.join(path.dirname(pkgJson), bin);
}

// Lints sourceDir and prints every message. selfHosted: the add-on has its own update_url (the GitHub builds);
// without it, the stricter rules for add-ons listed on addons.mozilla.org. Returns the number of problems
// that count: errors, and warnings that aren't allowed.
function lint(sourceDir, { selfHosted = false, webExtDir = __dirname } = {}) {
	const args = ['lint', '--source-dir', path.resolve(sourceDir), '--output', 'json'];
	if (selfHosted) args.push(SELF_HOSTED);
	const result = spawnSync(process.execPath, [webExtBin(webExtDir), ...args],
		{ cwd: path.dirname(path.resolve(sourceDir)), encoding: 'utf8', maxBuffer: LINT_OUTPUT_LIMIT });
	const jsonStart = result.stdout ? result.stdout.indexOf('{') : -1;
	let report;
	try { report = JSON.parse(result.stdout.slice(jsonStart)); } catch { report = null; }
	if (jsonStart < 0 || !report) fail(`web-ext lint gave no report:\n${result.stdout || ''}${result.stderr || ''}`);
	const where = m => m.file ? ` (${m.file}${m.line ? ':' + m.line : ''})` : '';
	const show = (kind, m) => console.log(`  ${kind} ${m.code}: ${m.message}${where(m)}`);
	let problems = 0;
	for (const message of report.errors || []) { show('error', message); problems++; }
	for (const message of report.warnings || []) {
		if (ALLOWED_WARNINGS.has(message.code)) show('warning (allowed)', message);
		else { show('warning', message); problems++; }
	}
	for (const message of report.notices || []) show('notice', message);
	return problems;
}

module.exports = { lint, webExtBin };

if (require.main === module) {
	const args = process.argv.slice(2);
	const sourceDir = args.find(a => !a.startsWith('-'));
	if (!sourceDir || args.some(a => a.startsWith('-') && a !== SELF_HOSTED)) fail(`Usage: node release/lint.js <source folder> [${SELF_HOSTED}]`);
	const problems = lint(sourceDir, { selfHosted: args.includes(SELF_HOSTED) });
	if (problems) fail(`web-ext lint: ${problems} problem(s), see above`);
	console.log('Lint: no errors or warnings that count');
}
