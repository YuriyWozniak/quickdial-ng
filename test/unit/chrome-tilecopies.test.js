// The tile-sized copies of the pictures in Chrome (chrome/js/background.js, app.TileCopies), without a browser: when they
// are made and dropped. How they are drawn and shown is checked in real Chrome (test/chrome/smoke.js).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadBackground } = require('./load');

const CHROME_PLATFORM = path.join('..', 'chrome', 'js', 'background.js');
const PICTURE = 'data:image/webp;base64,T0xE', NEW_PICTURE = 'data:image/webp;base64,TkVX';
// Keys in storage
const PICTURE_A = 'img_a', PICTURE_B = 'img_b', COPY_A = 'copy_a', COPY_B = 'copy_b';
const BOX = { width: 200, height: 150, fit: 'cover' };

// Chrome's background scripts, with a tile "a" that has a picture; drawings: what _draw was asked to draw, each with its finish(copy)
function load() {
	const sandbox = loadBackground(CHROME_PLATFORM), { app, browser } = sandbox, drawings = [];
	browser.store[PICTURE_A] = PICTURE;
	const draw = app.TileCopies._draw;
	app.TileCopies._draw = picture => new Promise(resolve => { drawings.push({ picture, finish: resolve }); });
	return { sandbox, app, browser, drawings, draw };
}
const settled = () => new Promise(resolve => { setTimeout(resolve); });

test('a copy is stored with the box it was made for, and once when asked for twice', async () => {
	const { app, browser, drawings } = load();
	const making = [app.Platform.makeTileCopies({ a: BOX }), app.Platform.makeTileCopies({ a: BOX })];
	await settled();
	assert.deepEqual(drawings.map(drawing => drawing.picture), [PICTURE]);
	drawings[0].finish('copy');
	await Promise.all(making);
	assert.deepEqual(JSON.parse(JSON.stringify(browser.store[COPY_A])), { box: BOX, picture: 'copy' });
	app.Platform.makeTileCopies({ a: BOX });
	await settled();
	assert.equal(drawings.length, 2, 'asked for again later, it is made again');
});

test('a copy goes before its picture changes, and with it', async () => {
	const { app, browser } = load();
	browser.store[COPY_A] = { box: BOX, picture: 'copy' };
	await app.Images.set('a', NEW_PICTURE);
	const [removed, stored] = browser.calls.slice(-2);
	assert.deepEqual([removed[0], [...removed[1]], stored[0], [...stored[1]]], ['remove', [COPY_A], 'set', [PICTURE_A]]);
	browser.store[COPY_A] = { box: BOX, picture: 'copy' };
	await app.Images.remove(['a']);
	assert.deepEqual(Object.keys(browser.store), []);
});

test('a copy of a picture that changed or went while it was drawn is dropped', async () => {
	for (const change of ['set', 'remove']) {
		const { app, browser, drawings } = load();
		const making = app.Platform.makeTileCopies({ a: BOX });
		await settled();
		await (change === 'set' ? app.Images.set('a', NEW_PICTURE) : app.Images.remove(['a']));
		drawings[0].finish('copy of the old one');
		await making;
		assert.ok(!(COPY_A in browser.store), change);
	}
});

test('a picture that can\'t be drawn, or a tile without one, stops nothing', async () => {
	const { app, browser } = load();
	browser.store[PICTURE_B] = PICTURE;
	app.TileCopies._draw = picture => picture ? Promise.reject(new Error('not a picture')) : null;
	await app.Platform.makeTileCopies({ gone: BOX, a: BOX, b: BOX });
	assert.deepEqual([browser.store[COPY_A].picture, browser.store[COPY_B].picture, 'copy_gone' in browser.store], [null, null, false], 'marked: the picture itself is shown');
});

test('no copy of a picture shown in its own size, nor of an animated one', async () => {
	const { app, sandbox, draw } = load();
	assert.equal(await draw(PICTURE, { ...BOX, fit: 'auto' }), null);
	Object.assign(sandbox, { Uint8Array });
	const header = (format, flags) => new Blob([Buffer.from('RIFF....WEBP' + format + '....', 'latin1'), Uint8Array.of(flags)]);
	const { _isAnimated } = app.TileCopies, ANIMATION = 0x02, TRANSPARENCY = 0x10;
	assert.deepEqual([await _isAnimated(header('VP8X', ANIMATION | TRANSPARENCY)), await _isAnimated(header('VP8X', TRANSPARENCY)), await _isAnimated(header('VP8 ', ANIMATION))], [true, false, false]);
});
