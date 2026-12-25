#!/usr/bin/env node
// Removes the comments from the extension's scripts, stylesheets and pages for the packages (release.js and the CI).
// src/ keeps them; in the package each of these files gets one line instead, which names the version, the licence and
// where the commented file is. Only comments go, and the lines that held nothing else: no minifying, names and layout stay.
// Every file is checked afterwards: a script must parse to the same syntax tree, a stylesheet to the same rules, and a
// page may differ only in its comments and spaces, so a stripped file can't behave differently from its source.
// The result depends only on the input, so release.js can build it again later and compare a signed file with it.
// Usage: node release/strip.js <source folder> <output folder>    (the output folder must be new or empty)
'use strict';
const fs = require('fs');
const path = require('path');
const espree = require('espree');
const cssTree = require('css-tree');

const REPOSITORY = 'https://github.com/YuriyWozniak/quickdial-ng';
const LICENSE = 'MPL-2.0';
const MANIFEST = 'manifest.json';
const ECMA_VERSION = 'latest';
// Keys of espree's nodes that only say where a node is: left out when two syntax trees are compared
const POSITION_KEYS = new Set(['start', 'end', 'range', 'loc']);
// In a script a comment separates tokens as a space does: a/**/b becomes "a b". Next to one of these characters
// no space is needed (f(/**/x) becomes f(x)).
const SEPARATORS = new Set([...'(){}[],;:\'"`']);
const BLANK = /^\s*$/;
const HTML_COMMENT = /<!--[\s\S]*?-->/g;
// A page's own code (a <script> without src, or a <style>): its comments would need the script or stylesheet rules
const INLINE_CODE = /<script\b(?![^>]*\bsrc=)[^>]*>|<style\b/i;
const DOCTYPE = /^<!DOCTYPE[^>]*>/i;

// The line each stripped file starts with (after <!DOCTYPE> in a page)
const notice = (version, file) =>
	`Quick Dial NG ${version} (${LICENSE}). Comments removed; the commented source: ${REPOSITORY}/blob/v${version}/src/${file}`;

// ---------- where the comments are: [start, end) ranges ----------

// A script as espree reads it (the parser ESLint uses), as a classic script or else as a module
function parseScript(text, options = {}) {
	const settings = { ecmaVersion: ECMA_VERSION, ...options };
	try { return espree.parse(text, { ...settings, sourceType: 'script' }); }
	catch (scriptError) {
		try { return espree.parse(text, { ...settings, sourceType: 'module' }); }
		catch { throw scriptError; }
	}
}

const scriptComments = text => parseScript(text, { comment: true, range: true }).comments.map(comment => comment.range);

// The end of the CSS string that starts at start (its closing quote; a string ends at a line break if not closed)
function styleStringEnd(text, start) {
	for (let i = start + 1; i < text.length; i++) {
		if (text[i] === '\\') i++;
		else if (text[i] === text[start]) return i;
		else if (text[i] === '\n') return i - 1;
	}
	return text.length - 1;
}

// The ")" of an unquoted url(...) that starts at start, or -1 when it isn't one (url("...") is read as a string)
function unquotedUrlEnd(text, start) {
	if (text.slice(start, start + 4).toLowerCase() !== 'url(' || /[\w-]/.test(text[start - 1] || '')) return -1;
	let i = start + 4;
	while (/\s/.test(text[i] || '')) i++;
	if (text[i] === '"' || text[i] === '\'') return -1;
	for (; i < text.length; i++) {
		if (text[i] === '\\') i++;
		else if (text[i] === ')') return i;
	}
	return text.length - 1;
}

// CSS comments: /* ... */ outside strings and unquoted url(...) (where // and /* are part of the address)
function styleComments(text) {
	const ranges = [];
	for (let i = 0; i < text.length; i++) {
		const urlEnd = unquotedUrlEnd(text, i);
		if (text[i] === '\\') i++;
		else if (text[i] === '"' || text[i] === '\'') i = styleStringEnd(text, i);
		else if (urlEnd >= 0) i = urlEnd;
		else if (text[i] === '/' && text[i + 1] === '*') {
			const close = text.indexOf('*/', i + 2);
			const end = close < 0 ? text.length : close + 2;
			ranges.push([i, end]);
			i = end - 1;
		}
	}
	return ranges;
}

function pageComments(text) {
	if (INLINE_CODE.test(text)) throw new Error('a <script> or <style> with code inside the page; keep code in .js and .css files');
	return [...text.matchAll(HTML_COMMENT)].map(match => [match.index, match.index + match[0].length]);
}

// ---------- removing them ----------

const isSpaceOrTab = char => char === ' ' || char === '\t';
// Where the spaces and tabs before position end, going back from it
function spacesBefore(text, position) {
	while (position > 0 && isSpaceOrTab(text[position - 1])) position--;
	return position;
}
// Where the spaces and tabs after position end
function spacesAfter(text, position) {
	while (position < text.length && isSpaceOrTab(text[position])) position++;
	return position;
}
const lineEndOf = (text, position) => { const lineBreak = text.indexOf('\n', position); return lineBreak < 0 ? text.length : lineBreak; };

// Removes the line from lineStart to nextStart (the start of the next line). When the line above is blank and the one
// below too (or the line was the first one), the blank one below goes as well: a comment between two blank lines
// leaves one blank line, and a file's opening comment doesn't leave the file starting with one.
function removeLine(text, lineStart, nextStart) {
	const lineAbove = text.slice(text.lastIndexOf('\n', lineStart - 2) + 1, Math.max(lineStart - 1, 0));
	const nextEnd = lineEndOf(text, nextStart);
	if ((lineStart === 0 || BLANK.test(lineAbove)) && nextEnd < text.length && BLANK.test(text.slice(nextStart, nextEnd))) nextStart = nextEnd + 1;
	return text.slice(0, lineStart) + text.slice(nextStart);
}

// Removes one comment, text[start, end). asSpace: the comment separates tokens (scripts), so it leaves a space between
// two tokens that would otherwise join, and a line break when it held one (a line break can end a statement).
function removeComment(text, start, end, asSpace) {
	const lineStart = text.lastIndexOf('\n', start - 1) + 1, lineEnd = lineEndOf(text, end);
	const codeBefore = !BLANK.test(text.slice(lineStart, start)), codeAfter = !BLANK.test(text.slice(end, lineEnd));
	if (!codeBefore && !codeAfter) return removeLine(text, lineStart, Math.min(lineEnd + 1, text.length));
	if (!codeAfter) return text.slice(0, spacesBefore(text, start)) + text.slice(spacesAfter(text, end));
	if (!codeBefore) return text.slice(0, start) + text.slice(spacesAfter(text, end));
	// Between two pieces of code: in a script, a space only where two tokens would join; in a stylesheet or page,
	// one space where there was space around the comment (there it can matter: "a /**/ b" is "a b", "a/**/b" is "ab")
	const left = spacesBefore(text, start), right = spacesAfter(text, end);
	let gap = '';
	if (asSpace) {
		if (text.slice(start, end).includes('\n')) gap = '\n';
		else if (!SEPARATORS.has(text[left - 1]) && !SEPARATORS.has(text[right])) gap = ' ';
	} else if (left < start || right > end) gap = ' ';
	return text.slice(0, left) + gap + text.slice(right);
}

// Removes the comments, last first so the positions of the others stay right
function removeComments(text, ranges, asSpace) {
	let result = text;
	for (const [start, end] of [...ranges].sort((first, second) => second[0] - first[0])) result = removeComment(result, start, end, asSpace);
	return result;
}

// ---------- checking the result ----------

const scriptTree = text => JSON.stringify(parseScript(text), (key, value) => POSITION_KEYS.has(key) ? undefined : value);
const styleRules = text => cssTree.generate(cssTree.parse(text));
const withoutSpaces = text => text.replace(/\s+/g, '');
// The text with the given [start, end) ranges cut out (ranges in order), nothing else changed
const withoutRanges = (text, ranges) => ranges.reduceRight((rest, [start, end]) => rest.slice(0, start) + rest.slice(end), text);

const TYPES = {
	'.js': {
		comments: scriptComments, asSpace: true,
		same: (original, stripped) => scriptTree(original) === scriptTree(stripped),
		withNotice: (text, line, lineBreak) => `// ${line}${lineBreak}${text}`
	},
	'.css': {
		comments: styleComments, asSpace: false,
		same: (original, stripped) => styleRules(original) === styleRules(stripped),
		withNotice: (text, line, lineBreak) => {
			if (text.startsWith('@charset')) throw new Error('@charset must stay first; the notice would go before it');
			return `/* ${line} */${lineBreak}${text}`;
		}
	},
	'.html': {
		comments: pageComments, asSpace: false,
		// The comments cut out of the original, spaces aside, must give the stripped page, and nothing like one may be left
		same: (original, stripped) => !stripped.includes('<!--') && withoutSpaces(stripped) === withoutSpaces(withoutRanges(original, pageComments(original))),
		withNotice: (text, line) => {
			const doctypeLength = (DOCTYPE.exec(text) || [''])[0].length;
			return text.slice(0, doctypeLength) + `<!-- ${line} -->` + text.slice(doctypeLength);
		}
	}
};

// ---------- files ----------

// One file of the package: a script, stylesheet or page without comments and with the notice; any other file as it is.
// name is its path in src/ with forward slashes.
function stripFile(name, data, version) {
	const type = TYPES[path.extname(name).toLowerCase()];
	if (!type) return data;
	try {
		const text = data.toString('utf8');
		const stripped = removeComments(text, type.comments(text), type.asSpace);
		if (!type.same(text, stripped)) throw new Error('removing the comments changed the code');
		return Buffer.from(type.withNotice(stripped, notice(version, name), text.includes('\r\n') ? '\r\n' : '\n'), 'utf8');
	} catch (error) {
		throw new Error(`${name}: ${error.message}`, { cause: error });
	}
}

// The package's files (a Map of path in src/ to contents, as release.js reads them) without comments
function stripSource(files) {
	if (!files.has(MANIFEST)) throw new Error(`no ${MANIFEST}`);
	const version = JSON.parse(files.get(MANIFEST).toString('utf8')).version;
	return new Map([...files].map(([name, data]) => [name, stripFile(name, data, version)]));
}

const bytesOf = files => [...files.values()].reduce((sum, data) => sum + data.length, 0);
// One line for the logs: how much smaller the package's files got
function summary(files, stripped) {
	const changed = [...files.keys()].filter(name => !files.get(name).equals(stripped.get(name))).length;
	return `Comments removed from ${changed} files: ${bytesOf(files)} -> ${bytesOf(stripped)} bytes`;
}

module.exports = { stripSource, stripFile, summary };

// ---------- command line ----------

function readFolder(folder) {
	const files = new Map();
	for (const name of fs.readdirSync(folder, { recursive: true })) {
		const filePath = path.join(folder, name);
		if (fs.statSync(filePath).isFile()) files.set(name.split(path.sep).join('/'), fs.readFileSync(filePath));
	}
	return files;
}

function writeFolder(files, folder) {
	for (const [name, data] of files) {
		const filePath = path.join(folder, ...name.split('/'));
		fs.mkdirSync(path.dirname(filePath), { recursive: true });
		fs.writeFileSync(filePath, data);
	}
}

if (require.main === module) {
	const fail = message => { console.error('Error: ' + message); process.exit(1); };
	const [sourceFolder, outputFolder, extra] = process.argv.slice(2);
	if (!sourceFolder || !outputFolder || extra) fail('Usage: node release/strip.js <source folder> <output folder>');
	if (fs.existsSync(outputFolder) && fs.readdirSync(outputFolder).length) fail(`${outputFolder} is not empty`);
	const files = readFolder(sourceFolder);
	let stripped;
	try { stripped = stripSource(files); } catch (error) { fail(error.message); }
	writeFolder(stripped, outputFolder);
	console.log(summary(files, stripped));
}
