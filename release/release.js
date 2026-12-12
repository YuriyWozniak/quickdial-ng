#!/usr/bin/env node
// Builds, signs and publishes a Quick Dial NG release. See README.md in this folder.
// Usage: node release/release.js <version> [--commit <rev>] [--notes <file>] [--xpi <file>]
//        [--no-updates-json] [--amo] [--keep-comments] [--dry-run] [--config <file>]
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const { lint: lintSource, webExtBin } = require('./lint.js');
const { stripSource, summary: stripSummary } = require('./strip.js');

const OWNER = 'YuriyWozniak', REPO = 'quickdial-ng', ADDON_ID = 'quickdial-ng@yuriywozniak';
const API = `https://api.github.com/repos/${OWNER}/${REPO}`;
const ROOT = path.resolve(__dirname, '..');

// ---------- arguments and config ----------
function parseArgs(argv) {
	const a = { flags: {} };
	for (let i = 0; i < argv.length; i++) {
		const v = argv[i];
		if (['--dry-run', '--no-updates-json', '--amo', '--keep-comments', '-h', '--help'].includes(v)) a.flags[v.replace(/^-+/, '')] = true;
		else if (/^--(commit|notes|xpi|config)$/.test(v)) {
			if (i + 1 >= argv.length) fail(`${v} needs a value`);
			a.flags[v.slice(2)] = argv[++i];
		} else if (v.startsWith('-')) fail(`Unknown option ${v}`);
		else if (!a.version) a.version = v;
		else fail(`Unexpected argument ${v}`);
	}
	return a;
}

function loadConfig(file) {
	const cfgPath = file ? path.resolve(file) : path.join(__dirname, 'config.local.json');
	let cfg = {};
	if (fs.existsSync(cfgPath)) cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
	else if (file) fail(`Config file not found: ${cfgPath}`);
	const base = path.dirname(cfgPath);
	const abs = p => p && path.resolve(base, p);
	return {
		keyFile: abs(process.env.QDNG_AMO_KEY_FILE || cfg.amoKeyFile),
		webExtDir: abs(process.env.QDNG_WEB_EXT_DIR || cfg.webExtDir) || __dirname,
		outDir: abs(process.env.QDNG_OUT_DIR || cfg.outDir) || path.join(__dirname, 'signed'),
	};
}

// ---------- helpers ----------
function fail(msg) { console.error('Error: ' + msg); process.exit(1); }
function log(msg) { console.log(msg); }

function git(args, opts = {}) {
	const r = spawnSync('git', args, { cwd: ROOT, encoding: opts.binary ? 'buffer' : 'utf8', maxBuffer: 64 << 20 });
	if (r.error) fail(`git ${args[0]}: ${r.error.message}`);
	if (r.status !== 0 && !opts.allowFail) fail(`git ${args.join(' ')} failed:\n${r.stderr}`);
	return opts.binary ? r.stdout : (r.status === 0 ? r.stdout.trim() : null);
}

// Minimal ZIP reader (stored and deflated entries), enough for .xpi files and git archives.
function readZip(buf) {
	let eocd = -1;
	for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--)
		if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
	if (eocd < 0) throw new Error('not a zip file');
	const count = buf.readUInt16LE(eocd + 10);
	let p = buf.readUInt32LE(eocd + 16);
	const files = new Map();
	for (let n = 0; n < count; n++) {
		if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('bad zip central directory');
		const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20);
		const nlen = buf.readUInt16LE(p + 28), xlen = buf.readUInt16LE(p + 30), clen = buf.readUInt16LE(p + 32);
		const local = buf.readUInt32LE(p + 42);
		const name = buf.toString('utf8', p + 46, p + 46 + nlen);
		p += 46 + nlen + xlen + clen;
		if (name.endsWith('/')) continue;
		const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
		const raw = buf.subarray(start, start + csize);
		if (method === 0) files.set(name, Buffer.from(raw));
		else if (method === 8) files.set(name, zlib.inflateRawSync(raw));
		else throw new Error(`unsupported zip method ${method} for ${name}`);
	}
	return files;
}

// Files of src/ at a commit, keyed by path relative to src/.
function sourceAt(commit) {
	const zip = readZip(git(['archive', '--format=zip', commit, 'src'], { binary: true }));
	const files = new Map();
	for (const [name, data] of zip) files.set(name.replace(/^src\//, ''), data);
	return files;
}

// The add-on's own update address (GitHub). addons.mozilla.org refuses it in listed add-ons, which
// update from AMO instead, so the AMO package is the source without it.
function withoutUpdateUrl(manifest) {
	const m = JSON.parse(manifest);
	const gecko = m.browser_specific_settings && m.browser_specific_settings.gecko;
	if (gecko) delete gecko.update_url;
	return m;
}

function amoSource(src) {
	const out = new Map(src);
	out.set('manifest.json', Buffer.from(JSON.stringify(withoutUpdateUrl(src.get('manifest.json')), null, 2) + '\n'));
	return out;
}

// The signer rewrites manifest.json and line endings may differ; compare what matters.
// A file signed through AMO (listed) has no update_url; it still matches the source.
function sameContent(name, a, b) {
	if (name === 'manifest.json') {
		try { return JSON.stringify(withoutUpdateUrl(a)) === JSON.stringify(withoutUpdateUrl(b)); } catch { return false; }
	}
	if (a.equals(b)) return true;
	const t = x => x.toString('latin1').replace(/\r\n/g, '\n');
	return t(a) === t(b);
}

// What goes into a package: the source without comments (strip.js), or as it is with --keep-comments
function packageSource(src, keepComments) {
	if (keepComments) { log('Comments kept (--keep-comments)'); return src; }
	let stripped;
	try { stripped = stripSource(src); } catch (e) { fail(`Removing the comments: ${e.message}`); }
	log(stripSummary(src, stripped));
	return stripped;
}

// How the files of a signed .xpi differ from the expected ones (none: they match)
function differences(files, expected) {
	const diffs = [];
	for (const n of files.keys()) if (!n.startsWith('META-INF/') && !expected.has(n)) diffs.push('only in .xpi: ' + n);
	for (const n of expected.keys()) {
		if (!files.has(n)) diffs.push('missing in .xpi: ' + n);
		else if (!sameContent(n, files.get(n), expected.get(n))) diffs.push('differs: ' + n);
	}
	return diffs;
}

// A signed file matches the source when it holds the source without comments (from the version that started stripping
// them on) or the source as it is (older versions, and builds made with --keep-comments). Returns which of the two.
function checkXpi(xpiPath, version, src) {
	const files = readZip(fs.readFileSync(xpiPath));
	if (!files.has('META-INF/mozilla.rsa')) fail(`${xpiPath} is not signed by Mozilla`);
	const v = JSON.parse(files.get('manifest.json')).version;
	if (v !== version) fail(`${xpiPath} contains version ${v}, not ${version}`);
	// An old source strip.js can't handle was never packaged without comments: only the source as it is can match
	let stripped = null;
	try { stripped = stripSource(src); } catch (e) { log(`The source can't be stripped (${e.message}); comparing with it as it is`); }
	const strippedDiffs = stripped ? differences(files, stripped) : null;
	if (strippedDiffs && !strippedDiffs.length) return 'without comments';
	const rawDiffs = differences(files, src);
	if (!rawDiffs.length) return 'with comments';
	fail(`${path.basename(xpiPath)} matches the source neither without comments nor with them:\n  ${(strippedDiffs || rawDiffs).join('\n  ')}`);
}

function sha256(file) { return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'); }

// ---------- signing ----------
function readKeys(file) {
	if (!file) fail('No AMO key file configured (amoKeyFile in release/config.local.json or QDNG_AMO_KEY_FILE).');
	if (!fs.existsSync(file)) fail(`AMO key file not found: ${file}`);
	const kv = {};
	for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
		const m = line.match(/^\s*(JWT_ISSUER|JWT_SECRET)\s*=\s*(\S+)\s*$/);
		if (m) kv[m[1]] = m[2];
	}
	if (!kv.JWT_ISSUER || !kv.JWT_SECRET || /^paste-/.test(kv.JWT_ISSUER) || /^paste-/.test(kv.JWT_SECRET))
		fail(`Fill in JWT_ISSUER and JWT_SECRET in ${file} first.`);
	return kv;
}

function writeSource(src, dir) {
	for (const [name, data] of src) {
		fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
		fs.writeFileSync(path.join(dir, name), data);
	}
}

// Lint exactly what will be signed, with the rules of lint.js. The GitHub builds are self-hosted: they have
// their own update_url, which the linter otherwise rejects as if they were listed on addons.mozilla.org.
// The AMO package (listed) is linted with the stricter listed rules.
function lint(src, cfg, listed) {
	const work = fs.mkdtempSync(path.join(os.tmpdir(), 'qdng-lint-'));
	try {
		const srcDir = path.join(work, 'src');
		writeSource(src, srcDir);
		log(`Linting the source (${listed ? 'listed' : 'self-hosted'} rules)...`);
		const problems = lintSource(srcDir, { selfHosted: !listed, webExtDir: cfg.webExtDir });
		if (problems) fail(`web-ext lint reported ${problems} problem(s) (see above); fix them before releasing.`);
		log('Lint: no errors or warnings that count');
	} finally {
		fs.rmSync(work, { recursive: true, force: true });
	}
}

// Package for uploading on addons.mozilla.org (Developer Hub › Upload New Version › On this site).
// Listed versions are reviewed by Mozilla and signed there, so nothing is signed or published here.
function buildAmo(src, cfg, zipPath) {
	const bin = webExtBin(cfg.webExtDir);
	const work = fs.mkdtempSync(path.join(os.tmpdir(), 'qdng-amo-'));
	try {
		const srcDir = path.join(work, 'src'), artifacts = path.join(work, 'out');
		writeSource(src, srcDir);
		const r = spawnSync(process.execPath, [bin, 'build', '--source-dir', srcDir, '--artifacts-dir', artifacts,
			'--filename', path.basename(zipPath), '--overwrite-dest'], { cwd: work, stdio: 'inherit' });
		if (r.status !== 0) fail(`web-ext build failed (exit ${r.status})`);
		fs.mkdirSync(path.dirname(zipPath), { recursive: true });
		fs.copyFileSync(path.join(artifacts, path.basename(zipPath)), zipPath);
		log(`AMO package: ${zipPath}`);
	} finally {
		fs.rmSync(work, { recursive: true, force: true });
	}
}

// The repository at the commit, for addons.mozilla.org's source code upload. Mozilla's policy asks for the original
// source of processed code: the package's files are (comments removed by strip.js), so the reviewers get the files
// they come from, and strip.js with them to compare.
function sourceArchive(commit, zipPath) {
	fs.mkdirSync(path.dirname(zipPath), { recursive: true });
	git(['archive', '--format=zip', '-o', zipPath, commit]);
}

// sourceCommit: the commit whose source is uploaded along with the package (null when the package is the source as it is)
function sign(src, cfg, xpiPath, sourceCommit) {
	const keys = readKeys(cfg.keyFile);
	const bin = webExtBin(cfg.webExtDir);
	const work = fs.mkdtempSync(path.join(os.tmpdir(), 'qdng-sign-'));
	try {
		const srcDir = path.join(work, 'src'), artifacts = path.join(work, 'out'), sourceZip = path.join(work, 'source.zip');
		writeSource(src, srcDir);
		if (sourceCommit) sourceArchive(sourceCommit, sourceZip);
		log('Signing on addons.mozilla.org (unlisted). Approval usually takes a few minutes...');
		const r = spawnSync(process.execPath, [bin, 'sign', '--source-dir', srcDir, '--artifacts-dir', artifacts,
			'--channel', 'unlisted', '--approval-timeout', '900000', ...(sourceCommit ? ['--upload-source-code', sourceZip] : [])], {
			cwd: work, stdio: 'inherit',
			env: { ...process.env, WEB_EXT_API_KEY: keys.JWT_ISSUER, WEB_EXT_API_SECRET: keys.JWT_SECRET },
		});
		if (r.status !== 0) fail(`web-ext sign failed (exit ${r.status})`);
		const out = fs.existsSync(artifacts) ? fs.readdirSync(artifacts).filter(f => f.endsWith('.xpi')) : [];
		if (out.length !== 1) fail(`Expected one signed .xpi, found ${out.length}`);
		fs.mkdirSync(path.dirname(xpiPath), { recursive: true });
		fs.copyFileSync(path.join(artifacts, out[0]), xpiPath);
		log(`Signed: ${xpiPath}`);
	} finally {
		fs.rmSync(work, { recursive: true, force: true });
	}
}

// ---------- GitHub ----------
function githubToken() {
	if (process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN;
	const r = spawnSync('git', ['credential', 'fill'], {
		cwd: ROOT, encoding: 'utf8', input: 'protocol=https\nhost=github.com\n\n',
		env: { ...process.env, GCM_INTERACTIVE: 'never', GIT_TERMINAL_PROMPT: '0' },
	});
	const m = r.status === 0 && r.stdout.match(/^password=(.+)$/m);
	if (!m) fail('No GitHub login found (set GITHUB_TOKEN or sign in with Git Credential Manager).');
	return m[1].trim();
}

async function gh(token, method, url, body, contentType = 'application/json') {
	const res = await fetch(url.startsWith('http') ? url : API + url, {
		method,
		headers: {
			Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json',
			'User-Agent': 'quickdial-ng-release', 'X-GitHub-Api-Version': '2022-11-28',
			...(body ? { 'Content-Type': contentType } : {}),
		},
		body: body && contentType === 'application/json' ? JSON.stringify(body) : body,
	});
	const text = await res.text();
	return { status: res.status, data: text ? JSON.parse(text) : null };
}

// ---------- main ----------
async function main() {
	const args = parseArgs(process.argv.slice(2));
	if (args.flags.help || !args.version) {
		log(fs.readFileSync(__filename, 'utf8').split('\n').slice(1, 4).map(l => l.replace(/^\/\/ ?/, '')).join('\n'));
		process.exit(args.version || args.flags.help ? 0 : 1);
	}
	const { version, flags } = args;
	if (!/^\d+(\.\d+){1,3}$/.test(version)) fail(`"${version}" is not a valid add-on version`);
	const dry = !!flags['dry-run'];
	const cfg = loadConfig(flags.config);
	const tag = 'v' + version, xpiName = `quickdial-ng-${version}.xpi`;
	const xpiPath = flags.xpi ? path.resolve(flags.xpi) : path.join(cfg.outDir, xpiName);
	if (dry) log('Dry run: nothing is signed, pushed or uploaded.');

	// 1. Which commit
	git(['fetch', '-q', '--tags', 'origin']);
	const rev = flags.commit || git(['log', '-1', '--format=%H', 'origin/develop', '--', 'src']);
	const commit = git(['rev-parse', '--verify', rev + '^{commit}']);
	if (git(['merge-base', '--is-ancestor', commit, 'origin/develop'], { allowFail: true }) === null)
		fail(`${commit.slice(0, 7)} is not on origin/develop; push it first.`);
	const src = sourceAt(commit);
	const srcVersion = JSON.parse(src.get('manifest.json')).version;
	if (srcVersion !== version) fail(`src/manifest.json at ${commit.slice(0, 7)} has version ${srcVersion}, not ${version}`);
	log(`Commit: ${commit.slice(0, 7)} ${git(['log', '-1', '--format=%s', commit])}`);

	// --amo: only the package for addons.mozilla.org; the release follows once Mozilla has signed it (--xpi)
	if (flags.amo) {
		const amo = packageSource(amoSource(src), flags['keep-comments']), zipPath = path.join(cfg.outDir, `quickdial-ng-${version}-amo.zip`);
		const sourceZipPath = flags['keep-comments'] ? null : path.join(cfg.outDir, `quickdial-ng-${version}-source.zip`);
		lint(amo, cfg, true);
		if (dry) log(`Would build ${zipPath}${sourceZipPath ? ` and ${sourceZipPath}` : ''}`);
		else {
			buildAmo(amo, cfg, zipPath);
			if (sourceZipPath) { sourceArchive(commit, sourceZipPath); log(`Source code for the reviewers: ${sourceZipPath}`); }
		}
		log('Next: https://addons.mozilla.org/developers/addons › Quick Dial NG › Upload New Version › "On this site", and upload it'
			+ (sourceZipPath ? ', with the source code archive.' : '.'));
		log(`After approval, download the signed file and run: node release/release.js ${version} --xpi <file> --notes <notes.md>`);
		return;
	}

	// 2. Signed file (the source is linted first whenever it is going to be signed, dry runs included)
	const toSign = !fs.existsSync(xpiPath) && !flags.xpi ? packageSource(src, flags['keep-comments']) : null;
	if (toSign) lint(toSign, cfg);
	if (fs.existsSync(xpiPath)) log(`Using signed file ${xpiPath}`);
	else if (flags.xpi) fail(`File not found: ${xpiPath}`);
	else if (dry) { log(`Would sign the source and save ${xpiPath}`); }
	else sign(toSign, cfg, xpiPath, flags['keep-comments'] ? null : commit);
	if (fs.existsSync(xpiPath)) log(`${xpiName}: signed, version ${version}, matches the source ${checkXpi(xpiPath, version, src)}`);

	// 3. Tag
	const remoteTag = git(['ls-remote', '--tags', 'origin', `refs/tags/${tag}`]);
	if (!remoteTag) {
		if (dry) log(`Would tag ${tag} -> ${commit.slice(0, 7)} and push it`);
		else {
			if (!git(['rev-parse', '-q', '--verify', `refs/tags/${tag}`], { allowFail: true })) git(['tag', tag, commit]);
			else if (git(['rev-parse', `${tag}^{commit}`]) !== commit) fail(`Local tag ${tag} points elsewhere; delete it first.`);
			git(['push', '-q', 'origin', `refs/tags/${tag}`]);
			log(`Tagged ${tag} -> ${commit.slice(0, 7)}`);
		}
	} else if (!remoteTag.startsWith(commit)) fail(`${tag} already exists on GitHub at a different commit: ${remoteTag}`);
	else log(`${tag} already on GitHub`);

	// 4. Release and asset
	const token = githubToken();
	let rel = await gh(token, 'GET', `/releases/tags/${tag}`);
	if (rel.status === 200) log(`Release ${tag} already exists`);
	else if (rel.status !== 404) fail(`GitHub returned ${rel.status} for release ${tag}`);
	else if (dry) log(`Would create release "Quick Dial NG ${version}"${flags.notes ? ` with notes from ${flags.notes}` : ''}`);
	else {
		const notes = flags.notes ? fs.readFileSync(flags.notes, 'utf8') : '';
		rel = await gh(token, 'POST', '/releases', { tag_name: tag, name: `Quick Dial NG ${version}`, body: notes, make_latest: 'legacy' });
		if (rel.status !== 201) fail(`Creating the release failed (${rel.status}): ${JSON.stringify(rel.data)}`);
		log(`Created release ${tag}`);
	}
	if (rel.data && rel.data.assets && rel.data.assets.some(a => a.name === xpiName)) log(`${xpiName} already attached`);
	else if (dry || !fs.existsSync(xpiPath)) log(`Would upload ${xpiName}`);
	else {
		const up = await gh(token, 'POST', `https://uploads.github.com/repos/${OWNER}/${REPO}/releases/${rel.data.id}/assets?name=${xpiName}`,
			fs.readFileSync(xpiPath), 'application/x-xpinstall');
		if (up.status !== 201) fail(`Upload failed (${up.status}): ${JSON.stringify(up.data)}`);
		log(`Uploaded ${xpiName} (${up.data.size} bytes)`);
	}

	// 5. updates.json, only for self-hosted builds. A file signed through AMO (listed) has no update_url: copies
	// installed from it update from AMO, and older GitHub copies reach AMO through the entries already listed.
	// (develop is protected against direct pushes: for a self-hosted build, use --no-updates-json and add the
	// entry to updates.json through a pull request.)
	const listed = fs.existsSync(xpiPath) &&
		!JSON.parse(readZip(fs.readFileSync(xpiPath)).get('manifest.json').toString('utf8'))
			.browser_specific_settings?.gecko?.update_url;
	if (listed && !flags['no-updates-json']) log('updates.json: not needed, the file is from addons.mozilla.org (no update_url)');
	else if (!flags['no-updates-json']) {
		const ujPath = path.join(ROOT, 'updates.json');
		const branch = git(['rev-parse', '--abbrev-ref', 'HEAD']);
		if (branch !== 'develop') fail(`updates.json is committed on develop, but ${branch} is checked out`);
		if (!dry) git(['pull', '-q', '--ff-only', 'origin', 'develop']);
		const data = JSON.parse(fs.readFileSync(ujPath, 'utf8'));
		const list = data.addons[ADDON_ID].updates;
		if (list.some(u => u.version === version)) log(`updates.json already lists ${version}`);
		else if (dry) log(`Would add ${version} to updates.json, commit and push`);
		else {
			list.push({
				version,
				update_link: `https://github.com/${OWNER}/${REPO}/releases/download/${tag}/${xpiName}`,
				update_hash: 'sha256:' + sha256(xpiPath),
			});
			fs.writeFileSync(ujPath, JSON.stringify(data, null, 2) + '\n');
			git(['add', 'updates.json']);
			git(['commit', '-q', '-m', `updates.json: add ${version}`, '--', 'updates.json']);
			git(['push', '-q', 'origin', 'develop']);
			log(`updates.json: added ${version}`);
		}
	}
	log(`Done: https://github.com/${OWNER}/${REPO}/releases/tag/${tag}`);
}

main().catch(e => fail(e.stack || String(e)));
