#!/usr/bin/env node
// The release notes of a version, from the "Release notes" section of amo-listing.md (### <version>, then a code block).
// Usage: node release/notes.js <version> [--out <file>]  prints the notes (or writes them to a file, for release.js --notes)
//        node release/notes.js <version> --amo-metadata <file>
//                                                        writes the version's metadata for web-ext sign --amo-metadata:
//                                                        these release notes and the Notes to Reviewer from README.md
//        node release/notes.js --check                   CI check: a version in src/manifest.json that isn't tagged yet
//                                                        (v<version> on origin) must have its notes in amo-listing.md
'use strict';
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const LISTING = path.join(__dirname, 'amo-listing.md');

function fail(msg) { console.error('Error: ' + msg); process.exit(1); }

// The text inside the code block under "### <version>" in the "## Release notes" section, or null
function notesOf(version) {
	const markdown = fs.readFileSync(LISTING, 'utf8').replace(/\r\n/g, '\n');
	const section = markdown.split(/^## /m).find(s => s.startsWith('Release notes'));
	if (!section) fail('amo-listing.md has no "## Release notes" section');
	const block = section.split(/^### /m).find(s => s.split('\n')[0].trim() === version);
	if (!block) return null;
	const codeBlock = block.match(/^```[^\n]*\n([\s\S]*?)^```/m);
	return codeBlock && codeBlock[1].trim() ? codeBlock[1].trim() + '\n' : null;
}

// The "Notes to Reviewer" code block in release/README.md, with <version> replaced by the version
function reviewerNotes(version) {
	const readme = fs.readFileSync(path.join(__dirname, 'README.md'), 'utf8').replace(/\r\n/g, '\n');
	const notesBlock = readme.match(/^Notes to Reviewer:\s*\n```[^\n]*\n([\s\S]*?)^```/m);
	if (!notesBlock) fail('release/README.md has no "Notes to Reviewer:" code block');
	return notesBlock[1].trim().replaceAll('<version>', version);
}

function tagExists(tag) {
	const result = spawnSync('git', ['ls-remote', '--tags', 'origin', `refs/tags/${tag}`], { cwd: ROOT, encoding: 'utf8' });
	if (result.status !== 0) fail(`git ls-remote failed:\n${result.stderr}`);
	return result.stdout.trim() !== '';
}

const args = process.argv.slice(2);
if (args[0] === '--check') {
	const { version } = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'manifest.json'), 'utf8'));
	if (tagExists(`v${version}`)) {
		console.log(`${version} is already submitted or released (tag v${version}); nothing to check.`);
	} else if (notesOf(version)) {
		console.log(`OK: release notes for ${version} found in release/amo-listing.md.`);
	} else {
		fail(`src/manifest.json is at ${version}, which isn't released yet, but release/amo-listing.md has no notes for it.\n` +
			`Add them under "## Release notes" as "### ${version}" followed by a code block.`);
	}
} else if (args[0] && !args[0].startsWith('-')) {
	const opts = {};
	for (let i = 1; i < args.length; i += 2) {
		if (!/^--(out|amo-metadata)$/.test(args[i])) fail(`Unknown option ${args[i]}`);
		if (!args[i + 1]) fail(`${args[i]} needs a file name`);
		opts[args[i].slice(2)] = args[i + 1];
	}
	const notes = notesOf(args[0]);
	if (!notes) fail(`No release notes for ${args[0]} in release/amo-listing.md`);
	if (opts['amo-metadata']) {
		// For web-ext sign --amo-metadata: the version's fields on addons.mozilla.org
		const metadata = { version: {
			'release_notes': { 'en-US': notes.trim() }, // AMO's field names
			'approval_notes': reviewerNotes(args[0]),
			compatibility: ['firefox'], // desktop only: Android can't replace the new tab page
		} };
		fs.writeFileSync(opts['amo-metadata'], JSON.stringify(metadata, null, 2) + '\n');
	}
	if (opts.out) fs.writeFileSync(opts.out, notes);
	else if (!opts['amo-metadata']) process.stdout.write(notes);
} else {
	fail('Usage: node release/notes.js <version> [--out <file>] [--amo-metadata <file>] | --check');
}
