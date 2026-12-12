// release/strip.js: the comments it removes from the package's scripts, stylesheets and pages, and what it must
// leave alone (strings, templates, regular expressions, addresses). Needs the release folder's packages:
// run "npm install" in release/ first (the CI's package job runs these tests).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const RELEASE = path.join(__dirname, '..', '..', 'release');
const SRC = path.join(__dirname, '..', '..', 'src');
const { stripFile, stripSource } = require(path.join(RELEASE, 'strip.js'));
const espree = require(require.resolve('espree', { paths: [RELEASE] }));

const VERSION = '1.2.3';
const NOTICE_START = `Quick Dial NG ${VERSION} (MPL-2.0). Comments removed; the commented source: https://github.com/YuriyWozniak/quickdial-ng/blob/v${VERSION}/src/`;
const SCRIPT = 'js/example.js', STYLESHEET = 'css/example.css', PAGE = 'html/example.html';
const PAGE_NOTICE = /<!-- Quick Dial NG [^>]*-->/;
const INLINE_CODE_ERROR = /code inside the page/;

const strip = (name, text) => stripFile(name, Buffer.from(text, 'utf8'), VERSION).toString('utf8');
// A stripped script or stylesheet without its first line (the notice), a page without the notice
function body(name, text) {
	const stripped = strip(name, text);
	return name.endsWith('.html') ? stripped.replace(PAGE_NOTICE, '') : stripped.slice(stripped.indexOf('\n') + 1);
}

test('strip: a script starts with the notice: version, licence and the commented file', () => {
	assert.equal(strip(SCRIPT, 'run();\n'), `// ${NOTICE_START}${SCRIPT}\nrun();\n`);
});

test('strip: text that only looks like a comment stays (strings, templates, regular expressions)', () => {
	const source = [
		'const address = \'http://example.com/*x*/\'; // the address',
		'const pattern = /\\/\\/not/g; /* trailing */',
		'const text = `// in a template ${value /* inside */}`;',
		''
	].join('\n');
	const expected = [
		'const address = \'http://example.com/*x*/\';',
		'const pattern = /\\/\\/not/g;',
		'const text = `// in a template ${value}`;',
		''
	].join('\n');
	assert.equal(body(SCRIPT, source), expected);
});

test('strip: a comment between tokens leaves a space where they would join, a line break where it had one', () => {
	assert.equal(body(SCRIPT, 'const sum = first/**/+second;\n'), 'const sum = first +second;\n');
	assert.equal(body(SCRIPT, 'call(/* first */value);\n'), 'call(value);\n');
	// A line break inside a comment ends the return statement: the stripped code must still return nothing
	assert.equal(body(SCRIPT, 'function nothing(){ return /* a\n b */ value; }\n'), 'function nothing(){ return\nvalue; }\n');
});

test('strip: lines that held only comments go, and a block between blank lines leaves one blank line', () => {
	const source = '// opening comment\n\n\'use strict\';\nfirst();\n\n// one\n// two\n\nsecond(); // end\n';
	assert.equal(body(SCRIPT, source), '\'use strict\';\nfirst();\n\nsecond();\n');
});

test('strip: Windows line breaks stay Windows line breaks, the notice\'s too', () => {
	assert.equal(strip(SCRIPT, 'first(); // x\r\n// y\r\nsecond();\r\n'), `// ${NOTICE_START}${SCRIPT}\r\nfirst();\r\nsecond();\r\n`);
});

test('strip: a script that doesn\'t parse stops it, naming the file', () => {
	assert.throws(() => strip(SCRIPT, 'const = ;'), error => error.message.startsWith(SCRIPT + ':'));
});

test('strip: stylesheets keep strings and unquoted addresses, and the space a comment stood in', () => {
	const source = 'a { background: url(//host/x.png); content: "/* not */"; } /* gone */\n'
		+ '/* a whole\n   block */\ndiv /* x */ p { color: red; }\n.first/**/.second { color: blue; }\n';
	const expected = 'a { background: url(//host/x.png); content: "/* not */"; }\ndiv p { color: red; }\n.first.second { color: blue; }\n';
	assert.equal(body(STYLESHEET, source), expected);
	assert.ok(strip(STYLESHEET, source).startsWith(`/* ${NOTICE_START}${STYLESHEET} */\n`));
});

test('strip: pages lose their comments and get the notice after <!DOCTYPE>', () => {
	const source = '<!DOCTYPE html>\n<html><body>\n<p>one</p>\n<!-- gone -->\n<p>two</p> <!-- end -->\n</body></html>\n';
	assert.ok(strip(PAGE, source).startsWith(`<!DOCTYPE html><!-- ${NOTICE_START}${PAGE} -->\n<html>`));
	assert.equal(body(PAGE, source), '<!DOCTYPE html>\n<html><body>\n<p>one</p>\n<p>two</p>\n</body></html>\n');
});

test('strip: a page with code of its own (inline <script> or <style>) is refused', () => {
	assert.throws(() => strip(PAGE, '<html><script>run();</script></html>'), INLINE_CODE_ERROR);
	assert.throws(() => strip(PAGE, '<html><style>p { color: red; }</style></html>'), INLINE_CODE_ERROR);
	assert.doesNotThrow(() => strip(PAGE, '<html><script src="x.js"></script></html>'));
});

test('strip: other files are left as they are', () => {
	const data = Buffer.from('{ "a": "/* not a comment */" }');
	assert.equal(stripFile('_locales/en/messages.json', data, VERSION), data);
	assert.equal(stripFile('img/icon.png', data, VERSION), data);
});

// The real extension: every file passes strip.js's own checks, and the notice is the only comment left
test('strip: the whole of src/', () => {
	const files = new Map();
	for (const name of fs.readdirSync(SRC, { recursive: true })) {
		const filePath = path.join(SRC, name);
		if (fs.statSync(filePath).isFile()) files.set(name.split(path.sep).join('/'), fs.readFileSync(filePath));
	}
	const stripped = stripSource(files);
	const notice = `Quick Dial NG ${JSON.parse(files.get('manifest.json')).version} (MPL-2.0)`;
	let scriptCount = 0;
	for (const [name, data] of stripped) {
		const text = data.toString('utf8');
		if (name.endsWith('.js')) {
			scriptCount++;
			const comments = espree.parse(text, { ecmaVersion: 'latest', comment: true }).comments;
			assert.equal(comments.length, 1, `${name}: only the notice is left`);
			assert.ok(comments[0].value.includes(notice), `${name}: the notice comes first`);
		} else if (name.endsWith('.css')) assert.equal(text.match(/\/\*/g).length, 1, `${name}: only the notice is left`);
		else if (name.endsWith('.html')) assert.equal(text.match(/<!--/g).length, 1, `${name}: only the notice is left`);
		else assert.equal(data, files.get(name), `${name}: unchanged`);
	}
	assert.ok(scriptCount > 0, 'found the scripts');
});
