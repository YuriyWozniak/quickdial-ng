#!/usr/bin/env node
// Which checks a change needs, from the files it changes. The CI runs only those (the "what changed" job of
// .github/workflows/ci.yml); locally the same answer says what to run before a pull request. See README.md.
//
//   node affected.js                    this branch against origin/develop, uncommitted and new files included
//   node affected.js <base> <head>      the changes between two commits (the CI)
//   node affected.js --all              every check (the CI for a release and for "Run workflow")
//   node affected.js --run              also runs the checks it names (npm run test:changed)
//   --github-output                     writes the answers as the step's outputs ($GITHUB_OUTPUT)
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const { execFileSync, spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const DEFAULT_BASE = 'origin/develop';

// A check is needed when a changed file (its path from the repository root) matches one of its patterns.
// Other files (the READMEs, screenshots, updates.json...) need none of these; the CI's release-notes checks always run (in its "what changed" job).
const CHECKS = {
	// ESLint and the type check: scripts and stylesheets anywhere, and their configuration
	lint: [/^src\//, /\.(js|mjs|cjs|css)$/, /^eslint-rules\//, /^(eslint\.config\.mjs|jsconfig\.json|package(-lock)?\.json)$/],
	unit: [/^(src|chrome)\//, /^release\/(build-chrome|chrome-store)\.js$/, /^test\/unit\//, /^package(-lock)?\.json$/],
	integration: [/^src\//, /^test\/(integration|lib)\//, /^test\/(mock\.js|index\.html|run\.js|package(-lock)?\.json)$/],
	// strip.js's tests and the unsigned package (strip.js compares every stripped file with its source)
	package: [/^src\//, /^release\/.*\.(js|json)$/, /^test\/release\//],
	// The integration suites again on the package without comments: only when the stripping itself changes,
	// since the package check above already proves each stripped file is its source without the comments
	packageTests: [/^release\/strip\.js$/, /^release\/package(-lock)?\.json$/],
	// The smoke test in real Firefox: the scripts, pages and manifest it runs (not the styles, pictures or texts)
	firefox: [/^src\/(js|html)\//, /^src\/manifest\.json$/, /^test\/firefox\//],
	// The smoke test of the Chrome build in a real Chromium: what the build is made of and with, and Playwright, which drives it
	// (not the store page's texts, which only the unit tests read)
	chrome: [/^src\/(js|html)\//, /^src\/manifest\.json$/, /^chrome\/(?!store-listing|README\.md$)/, /^release\/build-chrome\.js$/, /^test\/chrome\//, /^test\/package(-lock)?\.json$/],
};
// A change to how the checks are picked or run in the CI runs them all
const RUN_ALL = [/^\.github\/workflows\/ci\.yml$/, /^test\/affected\.js$/];

const args = process.argv.slice(2);
// Takes a flag (--run) out of the arguments; whether it was there
const takeFlag = name => { const index = args.indexOf(name); if (index < 0) return false; args.splice(index, 1); return true; };
const runAll = takeFlag('--all'), runChecks = takeFlag('--run'), toGithubOutput = takeFlag('--github-output');

const gitLines = gitArgs => execFileSync('git', gitArgs, { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean);
// The files changed between two commits; without them, on this branch since it left the base, plus uncommitted and new files
function changedFiles(base, head) {
	if (head) return gitLines(['diff', '--name-only', base, head]);
	const files = [...gitLines(['diff', '--name-only', `${base}...HEAD`]), ...gitLines(['diff', '--name-only', 'HEAD']), ...gitLines(['ls-files', '--others', '--exclude-standard'])];
	return [...new Set(files)];
}

const files = runAll ? [] : changedFiles(args[0] || DEFAULT_BASE, args[1]);
const everything = runAll || files.some(file => RUN_ALL.some(pattern => pattern.test(file)));
const needed = {};
for (const [check, patterns] of Object.entries(CHECKS)) needed[check] = everything || files.some(file => patterns.some(pattern => pattern.test(file)));
const neededNames = Object.keys(needed).filter(check => needed[check]);

console.log(runAll ? 'All checks asked for.' : `${files.length} file(s) changed${everything ? ', the checks themselves among them' : ''}.`);
console.log('Checks needed: ' + (neededNames.join(', ') || 'none'));
if (toGithubOutput) fs.appendFileSync(process.env.GITHUB_OUTPUT, Object.entries(needed).map(([check, isNeeded]) => `${check}=${isNeeded}\n`).join(''));
if (!runChecks) process.exit(0);

// --run: each needed check, as the CI runs it (the package's lint and web-ext build are left to the CI)
const run = (title, command, commandArgs, options = {}) => {
	console.log(`\n== ${title}`);
	return spawnSync(command, commandArgs, { cwd: ROOT, stdio: 'inherit', shell: command === 'npm', ...options }).status === 0;
};
const RUNNERS = {
	lint: () => run('lint and types', 'npm', ['run', 'check']),
	unit: () => run('unit tests', 'npm', ['run', 'test:unit']),
	integration: () => run('integration tests', process.execPath, ['run.js'], { cwd: __dirname }),
	package: () => run('strip.js tests (needs npm ci in release/)', 'npm', ['run', 'test:release']),
	firefox: () => run('Firefox smoke test (needs Firefox and geckodriver)', process.execPath, ['firefox/smoke.js'], { cwd: __dirname }),
	chrome: () => run('Chrome smoke test (needs Playwright\'s Chromium, or CHROME_BIN)', process.execPath, ['chrome/smoke.js'], { cwd: __dirname }),
	packageTests: () => {
		const packageDir = fs.mkdtempSync(path.join(os.tmpdir(), 'qdng-package-'));
		try {
			return run('package without comments', process.execPath, [path.join(ROOT, 'release', 'strip.js'), path.join(ROOT, 'src'), packageDir])
				&& run('integration tests (package)', process.execPath, ['run.js'], { cwd: __dirname, env: { ...process.env, QDNG_SRC: packageDir } });
		} finally { fs.rmSync(packageDir, { recursive: true, force: true }); }
	},
};
const failedChecks = neededNames.filter(check => !RUNNERS[check]());
console.log('\n' + (failedChecks.length ? 'Failed: ' + failedChecks.join(', ') : neededNames.length ? 'All needed checks passed.' : 'Nothing to run.'));
process.exit(failedChecks.length ? 1 : 0);
