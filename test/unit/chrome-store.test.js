// release/chrome-store.js against a pretend store: what it sends, and when it must send nothing.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { submit, describeStatus } = require('../../release/chrome-store.js');

const VERSION = '1.2.0', EARLIER = '1.1.0';
const PACKAGE = 'the package';
const revision = (version, state) => ({ state, distributionChannels: [{ deployPercentage: 100, crxVersion: version }] });
const PUBLIC_EARLIER = { publishedItemRevisionStatus: revision(EARLIER, 'PUBLISHED') };

// Answers each operation with the next of its answers (the last one again after that), and keeps what was asked
function pretendStore(suite, answers) {
	const calls = [], realFetch = globalThis.fetch;
	suite.after(() => { globalThis.fetch = realFetch; });
	globalThis.fetch = async (url, { method, headers, body }) => {
		const operation = url.split(':').pop(), queue = answers[operation];
		calls.push({ operation, method, url, headers, body: body && body.toString() });
		const { status = 200, ...answer } = queue.length > 1 ? queue.shift() : queue[0];
		return new Response(JSON.stringify(answer), { status });
	};
	return calls;
}
const operationsOf = calls => calls.map(call => call.operation);

test('the Chrome Web Store script', async suite => {
	const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'qdng-store-')), zipPath = path.join(workDir, 'package.zip');
	fs.writeFileSync(zipPath, PACKAGE);
	Object.assign(process.env, { CWS_ACCESS_TOKEN: 'token', CWS_PUBLISHER_ID: 'publisher' });
	suite.after(() => fs.rmSync(workDir, { recursive: true, force: true }));

	await suite.test('uploads the package, then sends it to review', async check => {
		const calls = pretendStore(check, { fetchStatus: [PUBLIC_EARLIER], upload: [{ uploadState: 'SUCCEEDED', crxVersion: VERSION }], publish: [{ state: 'PENDING_REVIEW' }] });
		assert.match(await submit(VERSION, zipPath), /1\.2\.0 is in review/);
		assert.deepEqual(operationsOf(calls), ['fetchStatus', 'upload', 'publish']);
		const [, upload, publish] = calls;
		assert.match(upload.url, /^https:\/\/chromewebstore\.googleapis\.com\/upload\/v2\/publishers\/publisher\/items\/[a-p]{32}:upload$/);
		assert.deepEqual([upload.method, upload.body, upload.headers.Authorization], ['POST', PACKAGE, 'Bearer token']);
		assert.deepEqual(JSON.parse(publish.body), { publishType: 'DEFAULT_PUBLISH' });
	});
	await suite.test('waits while the store unpacks the package', async check => {
		check.mock.timers.enable({ apis: ['setTimeout'] });
		const calls = pretendStore(check, { fetchStatus: [PUBLIC_EARLIER, { lastAsyncUploadState: 'IN_PROGRESS' }, { lastAsyncUploadState: 'SUCCEEDED' }],
			upload: [{ uploadState: 'IN_PROGRESS' }], publish: [{ state: 'PENDING_REVIEW' }] });
		let isDone = false;
		const sent = submit(VERSION, zipPath).finally(() => { isDone = true; });
		while (!isDone) { await new Promise(resolve => setImmediate(resolve)); check.mock.timers.runAll(); }
		await sent;
		assert.deepEqual(operationsOf(calls), ['fetchStatus', 'upload', 'fetchStatus', 'fetchStatus', 'publish']);
	});
	await suite.test('sends nothing when the version is already there', async check => {
		for (const status of [{ publishedItemRevisionStatus: revision(VERSION, 'PUBLISHED') }, { ...PUBLIC_EARLIER, submittedItemRevisionStatus: revision(VERSION, 'PENDING_REVIEW') }]) {
			const calls = pretendStore(check, { fetchStatus: [status] });
			assert.match(await submit(VERSION, zipPath), /already/);
			assert.deepEqual(operationsOf(calls), ['fetchStatus']);
		}
	});
	await suite.test('stops while an earlier version is in review, and when the extension was taken down', async check => {
		for (const [status, reason] of [[{ submittedItemRevisionStatus: revision(EARLIER, 'PENDING_REVIEW') }, /1\.1\.0 .*still on its way/], [{ takenDown: true }, /taken the extension down/]]) {
			const calls = pretendStore(check, { fetchStatus: [status] });
			await assert.rejects(submit(VERSION, zipPath), reason);
			assert.deepEqual(operationsOf(calls), ['fetchStatus']);
		}
	});
	await suite.test('sends the version again after a rejection', async check => {
		const calls = pretendStore(check, { fetchStatus: [{ ...PUBLIC_EARLIER, submittedItemRevisionStatus: revision(VERSION, 'REJECTED') }],
			upload: [{ uploadState: 'SUCCEEDED', crxVersion: VERSION }], publish: [{ state: 'PENDING_REVIEW' }] });
		await submit(VERSION, zipPath);
		assert.deepEqual(operationsOf(calls), ['fetchStatus', 'upload', 'publish']);
	});
	await suite.test('never sends to review a package that failed or holds another version', async check => {
		for (const [upload, reason] of [[{ uploadState: 'FAILED' }, /did not succeed \(FAILED\)/], [{ uploadState: 'SUCCEEDED', crxVersion: EARLIER }, /holds version 1\.1\.0/],
			[{ status: 403, error: { message: 'no access' } }, /HTTP 403.*no access/]]) {
			const calls = pretendStore(check, { fetchStatus: [PUBLIC_EARLIER], upload: [upload] });
			await assert.rejects(submit(VERSION, zipPath), reason);
			assert.deepEqual(operationsOf(calls), ['fetchStatus', 'upload']);
		}
	});
	await suite.test('says what is in the store and what is in review', async check => {
		pretendStore(check, { fetchStatus: [{ ...PUBLIC_EARLIER, submittedItemRevisionStatus: revision(VERSION, 'PENDING_REVIEW') }] });
		assert.equal(await describeStatus(), 'In the store: 1.1.0 (PUBLISHED)\nSent to review: 1.2.0 (PENDING_REVIEW)');
	});
});
