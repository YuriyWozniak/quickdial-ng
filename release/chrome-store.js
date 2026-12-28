#!/usr/bin/env node
// Sends the Chrome package (build-chrome.js --zip) to the Chrome Web Store through its API (v2), and says where it stands.
// The Chrome Web Store workflow runs it. The API has no way to change the store page: its texts and pictures are changed
// by hand in the dashboard (../chrome/store-listing.md).
// CWS_ACCESS_TOKEN: a Google access token for the chromewebstore scope, never printed. CWS_PUBLISHER_ID: the publisher's
// id, in the address of the dashboard.
'use strict';
const fs = require('fs');

const SCRIPT = 'node release/chrome-store.js';
const USAGE = `Usage: ${SCRIPT} status                        the version in the store and the one in review
       ${SCRIPT} submit <version> <file.zip>   upload the package and send it to Google's review; once approved, it is public`;

const API = 'https://chromewebstore.googleapis.com';
const ITEM_ID = 'knlaijehdgpikialdpmobcgonccgamep';
const STORE_PAGE = 'https://chromewebstore.google.com/detail/' + ITEM_ID;
const ENV_TOKEN = 'CWS_ACCESS_TOKEN', ENV_PUBLISHER = 'CWS_PUBLISHER_ID';
// The API's words for a package just uploaded and for a version sent to review
const UploadState = Object.freeze({ succeeded: 'SUCCEEDED', inProgress: 'IN_PROGRESS' });
const ItemState = Object.freeze({ inReview: 'PENDING_REVIEW', staged: 'STAGED', published: 'PUBLISHED' });
const PUBLISH_WHEN_APPROVED = 'DEFAULT_PUBLISH';
const PROCESSING_CHECKS = 30, PROCESSING_WAIT_MS = 10000; // the store unpacks a large package after the upload

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

function env(name) {
	if (!process.env[name]) throw new Error(`${name} is not set`);
	return process.env[name];
}

async function request(method, operation, { upload = false, headers = {}, body } = {}) {
	const url = `${API}${upload ? '/upload' : ''}/v2/publishers/${env(ENV_PUBLISHER)}/items/${ITEM_ID}:${operation}`;
	const response = await fetch(url, { method, headers: { Authorization: `Bearer ${env(ENV_TOKEN)}`, ...headers }, body });
	const text = await response.text();
	let data;
	try { data = text ? JSON.parse(text) : {}; } catch { data = { error: { message: text } }; }
	if (!response.ok) throw new Error(`The store refused to ${operation} (HTTP ${response.status}): ${JSON.stringify(data.error || data)}`);
	return data;
}

const fetchStatus = () => request('GET', 'fetchStatus');

// { version, state } of a revision in the store's status; null when there is none
function revisionOf(status) {
	if (!status) return null;
	const [channel] = status.distributionChannels || [];
	return { version: channel ? channel.crxVersion : null, state: status.state };
}
const describe = revision => revision ? `${revision.version} (${revision.state})` : 'none';

async function uploadPackage(zipPath, version) {
	const uploaded = await request('POST', 'upload', { upload: true, headers: { 'Content-Type': 'application/zip' }, body: fs.readFileSync(zipPath) });
	let state = uploaded.uploadState;
	for (let check = 0; state === UploadState.inProgress && check < PROCESSING_CHECKS; check++) {
		await wait(PROCESSING_WAIT_MS);
		state = (await fetchStatus()).lastAsyncUploadState;
	}
	if (state !== UploadState.succeeded) throw new Error(`The upload did not succeed (${state}); the dashboard says more`);
	if (uploaded.crxVersion && uploaded.crxVersion !== version) throw new Error(`The package holds version ${uploaded.crxVersion}, not ${version}; it was not sent to review`);
}

/** Uploads the package and sends it to review. A version already there is left alone, so a job can be run again.
 * @param {string} version @param {string} zipPath @returns {Promise<string>} what happened, for the log */
async function submit(version, zipPath) {
	const status = await fetchStatus();
	const published = revisionOf(status.publishedItemRevisionStatus), submitted = revisionOf(status.submittedItemRevisionStatus);
	if (status.takenDown) throw new Error('The store has taken the extension down; the dashboard says why');
	if (published && published.version === version) return `${version} is already public: ${STORE_PAGE}`;
	if (submitted && (submitted.state === ItemState.inReview || submitted.state === ItemState.staged)) {
		if (submitted.version === version) return `${version} was already sent (${submitted.state})`;
		throw new Error(`Version ${describe(submitted)} is still on its way: wait until it is public, or cancel it in the dashboard, then run this job again`);
	}
	await uploadPackage(zipPath, version);
	const { state, warningInfo } = await request('POST', 'publish', {
		headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ publishType: PUBLISH_WHEN_APPROVED }) });
	const warnings = ((warningInfo || {}).warnings || []).map(warning => `\nWarning from the store: ${warning.description || warning.reason}`);
	if (state !== ItemState.inReview && state !== ItemState.published) throw new Error(`The store did not take ${version} (${state})${warnings.join('')}`);
	const outcome = state === ItemState.published ? `is public: ${STORE_PAGE}` : 'is in review; once Google approves it, it is public without another step';
	return `${version} ${outcome}${warnings.join('')}`;
}

async function describeStatus() {
	const status = await fetchStatus();
	return [`In the store: ${describe(revisionOf(status.publishedItemRevisionStatus))}`,
		`Sent to review: ${describe(revisionOf(status.submittedItemRevisionStatus))}`,
		...(status.warned ? ['The store has warned about a policy violation: see the dashboard'] : []),
		...(status.takenDown ? ['The store has taken the extension down: see the dashboard'] : [])].join('\n');
}

module.exports = { submit, describeStatus };
if (require.main === module) {
	const [command, ...args] = process.argv.slice(2);
	const run = command === 'status' && !args.length ? describeStatus : command === 'submit' && args.length === 2 ? () => submit(args[0], args[1]) : null;
	if (!run) { console.error(USAGE); process.exit(2); }
	run().then(console.log, error => { console.error('Error: ' + error.message); process.exitCode = 1; });
}
