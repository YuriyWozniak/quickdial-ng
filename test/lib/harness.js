// The test harness: a copy of the extension served over HTTP, the browser, and one fresh page per suite.
// Used by run.js (the page suites) and screenshots/make-screenshots.js. See ../README.md.
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http');

const ROOT = path.resolve(__dirname, '..', '..');
// The extension under test: src/, or another copy of it from QDNG_SRC (the CI tests the package without comments that way)
const SRC = process.env.QDNG_SRC ? path.resolve(process.env.QDNG_SRC) : path.join(ROOT, 'src');
const TEST = path.join(ROOT, 'test');

function playwright() {
	try { return require('playwright'); }
	catch { console.error('Playwright not found. Run "npm ci" in the test folder.'); process.exit(1); }
}

// A temporary copy of src/ that runs against the simulated API: the extension's files at the top
// (so absolute paths like /js/ui.js work), plus index.html, mock.js and bg.html (the background page).
// pageScript: extra code run in every extension page right after the mock is set up.
function prepare({ prefix = 'qdng-test-', pageScript = '' } = {}) {
	const copyDir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
	fs.cpSync(SRC, copyDir, { recursive: true });
	for (const fileName of ['mock.js', 'index.html']) fs.copyFileSync(path.join(TEST, fileName), path.join(copyDir, fileName));
	const backgroundScripts = JSON.parse(fs.readFileSync(path.join(SRC, 'manifest.json'), 'utf8')).background.scripts;
	fs.writeFileSync(path.join(copyDir, 'bg.html'), '<!doctype html><html><head><script>window.browser = top.makeBrowser(window, "bg");</script>'
		+ backgroundScripts.map(script => `<script src="${script}"></script>`).join('') + '</head><body></body></html>');
	const mockScript = `<script>window.browser = top.makeBrowser(window, "dial");${pageScript}</script>`;
	for (const pageFile of ['dial.html', 'html/settings.html', 'html/properties.html']) {
		const filePath = path.join(copyDir, pageFile), html = fs.readFileSync(filePath, 'utf8');
		if (!/<head[^>]*>/.test(html)) throw new Error(pageFile + ': no <head>');
		fs.writeFileSync(filePath, html.replace(/<head[^>]*>/, headTag => headTag + mockScript));
	}
	return copyDir;
}

const CONTENT_TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json',
	'.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.gif': 'image/gif', '.jpg': 'image/jpeg', '.ico': 'image/x-icon' };
const contentTypeOf = filePath => CONTENT_TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
// A file asked for with ?unsized is sent without its size (no Content-Length), in pieces of this many bytes with this
// pause between them (ms), as a server streams a large answer: so a browser that stops reading stops it midway
const UNSIZED_PIECE_BYTES = 16 * 1024, UNSIZED_PIECE_PAUSE = 5;
function sendInPieces(filePath, response, sent) {
	const content = fs.readFileSync(filePath);
	response.writeHead(200, { 'Content-Type': contentTypeOf(filePath) });
	const sendNext = () => {
		if (response.destroyed) return; // The browser closed the connection
		if (sent.bytes >= content.length) { sent.complete = true; response.end(); return; }
		const piece = content.subarray(sent.bytes, sent.bytes + UNSIZED_PIECE_BYTES);
		sent.bytes += piece.length;
		response.write(piece);
		setTimeout(sendNext, UNSIZED_PIECE_PAUSE);
	};
	sendNext();
}
// Serves a folder on a free local port. Resolves to { port, close, sent }: sent lists what was sent for each request,
// as { address (path and query), bytes, complete, over }; over once the answer is finished or the connection closed.
async function serve(rootDir) {
	const sentList = [];
	const server = http.createServer((request, response) => {
		const requestUrl = new URL(request.url, 'http://localhost');
		const filePath = path.join(rootDir, decodeURIComponent(requestUrl.pathname));
		if (!filePath.startsWith(rootDir) || !fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) { response.writeHead(404); return response.end(); }
		const sent = { address: requestUrl.pathname + requestUrl.search, bytes: 0, complete: false, over: false };
		sentList.push(sent);
		response.on('close', () => { sent.over = true; });
		if (requestUrl.searchParams.has('unsized')) return sendInPieces(filePath, response, sent);
		const size = fs.statSync(filePath).size;
		response.writeHead(200, { 'Content-Type': contentTypeOf(filePath), 'Content-Length': size });
		response.on('finish', () => { sent.bytes = size; sent.complete = true; });
		fs.createReadStream(filePath).pipe(response);
	});
	await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
	return { port: server.address().port, close: () => new Promise(resolve => server.close(resolve)), sent: sentList };
}

// Playwright's own Chromium, or else Edge / Chrome if it isn't downloaded. QDNG_BROWSER=chrome (or msedge) uses
// only that installed browser: the CI's machines have Chrome, so they skip downloading Chromium.
async function launch(port) {
	const { chromium } = playwright();
	const errors = [];
	// The server port is picked by the system; Chromium refuses some ports (e.g. 6566) unless allowed
	const args = ['--explicitly-allowed-ports=' + port];
	const choices = process.env.QDNG_BROWSER ? [{ channel: process.env.QDNG_BROWSER, args }] : [{ args }, { channel: 'msedge', args }, { channel: 'chrome', args }];
	for (const launchOptions of choices) {
		try { return await chromium.launch(launchOptions); } catch (e) { errors.push(e.message.split('\n')[0]); }
	}
	throw new Error('No browser could be started. Run "npx playwright install chromium" in the test folder.\n  ' + errors.join('\n  '));
}

// Console messages that are expected: missing icons and favicons, blocked outside requests, pages
// talking to a background page that isn't loaded, and the sandbox blocking a downloaded page's scripts.
const EXPECTED_CONSOLE_ERRORS = [/no receiver/, /^Failed to load resource/, /'allow-scripts' permission is not set/];
// The size of the test browser's window: tall enough for both frames (background above, dial below), so clicks in the dial frame land
const VIEWPORT = { width: 1240, height: 1440 };
// How long waitFor and download wait by default (ms); at most this many script errors are reported per suite
const WAIT_TIMEOUT = 10000, DIALOG_TIMEOUT = 5000, MAX_REPORTED_ERRORS = 10;
// How often waitForSent looks whether the test server's answer is over (ms)
const SENT_POLL = 20;

const show = value => value === undefined ? '' : (typeof value === 'string' ? value : JSON.stringify(value));
const same = (first, second) => JSON.stringify(first) === JSON.stringify(second);

// One suite's page: a fresh browser context (empty storage, no bookmarks) with index.html loaded.
// The methods below are what suites use; code passed to inHost/waitFor runs in the page, not in Node.
class TestPage {
	static async open(browser, port, { dir, coverage, sent = [] } = {}) {
		const testPage = new TestPage();
		testPage.port = port;
		testPage.base = `http://127.0.0.1:${port}/`;
		testPage.dir = dir;
		testPage.sentList = sent;
		testPage.lines = [];
		testPage.passed = 0;
		testPage.failed = 0;
		testPage.errors = [];
		testPage.context = await browser.newContext({ acceptDownloads: true, viewport: VIEWPORT });
		// Tiles without a picture download their site (Refresh). Nothing leaves this computer: other sites
		// answer with a stub page titled with their host, readable from the test pages as the extension's
		// host permission allows, also when asked with the user's cookies (site icons).
		const localOrigin = new URL(testPage.base).origin;
		await testPage.context.route(url => /^https?:$/.test(url.protocol) && url.origin !== localOrigin, route => route.fulfill({
			status: 200, contentType: 'text/html', headers: { 'access-control-allow-origin': localOrigin, 'access-control-allow-credentials': 'true' },
			body: `<!doctype html><html><head><title>${new URL(route.request().url()).host}</title></head><body></body></html>` }));
		testPage.page = await testPage.context.newPage();
		testPage.page.on('console', message => {
			if (message.type() === 'error' && !EXPECTED_CONSOLE_ERRORS.some(expected => expected.test(message.text()))) testPage.errors.push(message.text());
		});
		testPage.page.on('pageerror', error => testPage.errors.push(String(error.stack || error).split('\n').slice(0, 3).map(line => line.trim()).join(' | ')));
		if (coverage) testPage.coverage = await coverage.attach(testPage.page);
		await testPage.page.goto(testPage.base + 'index.html');
		return testPage;
	}

	/** Records a check: description says what should be true; found (shown on failure) is what was found. */
	check(description, passed, found) {
		if (passed) this.passed++; else this.failed++;
		this.lines.push((passed ? 'PASS ' : 'FAIL ') + description + (passed || found === undefined ? '' : '\n     got: ' + show(found)));
		return !!passed;
	}
	/** Deep equality of plain data (as JSON). */
	same(first, second) { return same(first, second); }
	/** A line of information in the report (not a check). */
	log(text) { this.lines.push('     ' + text); }

	/** Runs pageFunction(arg) in the host page (index.html) and returns its result. */
	inHost(pageFunction, arg) { return this.page.evaluate(pageFunction, arg); }
	/** Waits until condition(arg), run in the host page, returns something truthy, and returns it. */
	async waitFor(what, condition, arg, timeout = WAIT_TIMEOUT) {
		try { return await (await this.page.waitForFunction(condition, arg, { timeout, polling: 25 })).jsonValue(); }
		catch (e) { throw new Error('timed out waiting for ' + what + (e.message.includes('Timeout') ? '' : ': ' + e.message.split('\n')[0]), { cause: e }); }
	}
	/** The frame of an extension page ('bg' or 'dial'), and functions run in it. */
	async frame(role = 'dial') { return (await this.page.$('#' + role)).contentFrame(); }
	async inFrame(role, pageFunction, arg) { return (await this.frame(role)).evaluate(pageFunction, arg); }
	inDial(pageFunction, arg) { return this.inFrame('dial', pageFunction, arg); }
	/** A locator in the dial frame (dial, Settings or Properties, whichever page is loaded there). */
	dial() { return this.page.frameLocator('#dial'); }

	/** Waits until the background page has nothing left to do (see waitForBackgroundIdle in index.html). */
	idle() { return this.page.evaluate(() => waitForBackgroundIdle()); }
	/** (Re)starts the background page and waits until it is idle. */
	async loadBg() {
		await this.page.evaluate(() => loadFrame('bg', 'bg.html'));
		await this.idle();
	}
	/** Opens the dial (query: e.g. '?path=/Folder') and waits until it shows its tiles. */
	async loadDial(query = '') {
		await this.page.evaluate(src => loadFrame('dial', src), 'dial.html' + query);
		await this.waitFor('the dial to draw', () => {
			const dialWindow = frameWindow('dial');
			return dialWindow.dialPage && dialWindow.dialPage.folder && dialWindow.dialGrid.grid && dialWindow.document.querySelector('table.qd-grid');
		});
	}
	/** Opens Settings on a section and waits until its form and themes are filled in. */
	async loadSettings(tab = '') {
		await this.page.evaluate(src => loadFrame('dial', src), 'html/settings.html' + (tab ? '?tab=' + tab : ''));
		await this.waitFor('Settings to load', () => { const settingsWindow = frameWindow('dial'); return settingsWindow.settingsPage && settingsWindow.settingsPage.settings && settingsWindow.settingsPage.Themes.cards; });
	}
	/** Answers the dialog (QDUI.dialog) open in a frame: fills its fields with values (null: keep), then
	 * clicks OK, or Cancel when ok is false. Returns { title, error }: error is the dialog's message
	 * when it refused the values and stays open, else null. where: a frame locator (default: the dial frame). */
	async answer({ values = [], ok = true, where } = {}) {
		const dialogBox = (where || this.dial()).locator('.qd-overlay:not(.is-closing) > .qd-dialog');
		await dialogBox.waitFor({ timeout: DIALOG_TIMEOUT }).catch(() => { throw new Error('no dialog appeared'); });
		await dialogBox.evaluate(box => Promise.all(box.getAnimations().map(animation => animation.finished))); // popped in: see settled()
		const dialogElement = await dialogBox.elementHandle();
		const title = await dialogBox.locator('.qd-title').textContent();
		for (let i = 0; i < values.length; i++) if (values[i] != null) await dialogBox.locator('input').nth(i).fill(values[i]);
		await dialogBox.locator('.qd-dialog-actions .qd-btn').nth(ok ? 1 : 0).click();
		// This same dialog still open (another one may have opened after it): it refused the values
		const error = await dialogElement.evaluate(dialog => dialog.isConnected && !dialog.parentNode.classList.contains('is-closing') ? dialog.querySelector('.qd-dialog-error').textContent : null);
		return { title, error };
	}
	/** What the test server sent for an address of the test server (the last request for it), once that answer is over:
	 * { bytes, complete }, complete false when the browser stopped the download. */
	async waitForSent(address) {
		const { pathname, search } = new URL(address), deadline = Date.now() + WAIT_TIMEOUT;
		for (;;) {
			const sent = this.sentList.filter(entry => entry.address === pathname + search).pop();
			if (sent && sent.over) return { bytes: sent.bytes, complete: sent.complete };
			if (Date.now() > deadline) throw new Error('timed out waiting for the test server to answer ' + pathname + search);
			await new Promise(resolve => setTimeout(resolve, SENT_POLL));
		}
	}
	/** Runs action() and returns the file it downloads: { name, text }. */
	async download(action) {
		const [download] = await Promise.all([this.page.waitForEvent('download', { timeout: WAIT_TIMEOUT }), action()]);
		return { name: download.suggestedFilename(), text: fs.readFileSync(await download.path(), 'utf8') };
	}

	/** Waits until the dial's open popup or dialog (selector: its box) has popped in (css/ui.css, qd-pop): while it still
	 * moves, a click can land beside its target. */
	settled(selector) {
		return this.inDial(boxSelector => {
			const box = document.querySelector('.qd-overlay:not(.is-closing) > ' + boxSelector);
			return box ? Promise.all(box.getAnimations().map(animation => animation.finished)).then(() => true) : false;
		}, selector);
	}

	async close() {
		const errors = this.errors.slice(0, MAX_REPORTED_ERRORS);
		this.check('no script errors', errors.length === 0, errors);
		if (this.coverage) await this.coverage.snapshot();
		await this.context.close();
	}
}

module.exports = { ROOT, SRC, TEST, prepare, serve, launch, playwright, TestPage, same };
