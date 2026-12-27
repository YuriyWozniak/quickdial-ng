// QDThemes (js/themes.js): the style rules, theme files and CSS helpers, shared by the background page,
// the dial, Settings and Properties; QDThemeList (js/themelist.js): the built-in themes and title fonts, for Settings;
// QDTileLook (js/tilelook.js): the click effects, for the pages that draw tiles. Which page loads which is checked too.
//
// The three are loaded into a sandbox (./load.js) after common.js, as the Settings page loads them. A style is the part of
// the settings a theme sets (CLASSIC shows all its keys: colours, page margin, tile and title styles);
// normalize() is the gate every style passes: valid values are kept, others replaced by Classic's.
// Values made in the sandbox are compared through plain() (another realm's arrays and objects).
// Related: storing custom themes and putting one on the dial are integration tests (integration/themes.js).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { load, loadBackground, plain } = require('./load');
const { BUILTIN_THEMES } = require('../lib/fixtures');

const { QDThemes: Themes, QDThemeList: ThemeList, QDTileLook: TileLook } = load('js/common.js', 'js/themes.js', 'js/themelist.js', 'js/tilelook.js');
// The tile style (grid.cells) a style comes out of normalize() with
const normalizedCells = style => plain(Themes.normalize(style)).grid.cells;
const CLASSIC = ThemeList.BUILTIN[0], ANORI = ThemeList.BUILTIN[1];
// The scripts each page loads, in order (manifest.json, the html files)
const SRC = path.join(__dirname, '..', '..', 'src');
const scriptsOf = page => [...fs.readFileSync(path.join(SRC, page), 'utf8').matchAll(/<script[^>]* src="([^"]+)"/g)].map(match => match[1].replace(/^(\.\.)?\//, ''));
const PAGE_SCRIPTS = {
	background: JSON.parse(fs.readFileSync(path.join(SRC, 'manifest.json'), 'utf8')).background.scripts,
	dial: scriptsOf('dial.html'), settings: scriptsOf('html/settings.html'), properties: scriptsOf('html/properties.html')
};

test('who loads what: themes.js everywhere after common.js, tilelook.js where tiles are drawn, themelist.js in Settings only', () => {
	const loads = (page, script) => PAGE_SCRIPTS[page].includes('js/' + script);
	const after = (page, first, second) => PAGE_SCRIPTS[page].indexOf('js/' + first) < PAGE_SCRIPTS[page].indexOf('js/' + second);
	for (const page of Object.keys(PAGE_SCRIPTS)) assert.ok(loads(page, 'themes.js') && after(page, 'common.js', 'themes.js'), page + ': themes.js after common.js');
	assert.deepEqual(Object.keys(PAGE_SCRIPTS).filter(page => loads(page, 'tilelook.js')), ['dial', 'settings', 'properties']);
	assert.deepEqual(Object.keys(PAGE_SCRIPTS).filter(page => loads(page, 'themelist.js')), ['settings']);
	for (const page of ['dial', 'settings', 'properties']) assert.ok(after(page, 'themes.js', 'tilelook.js'), page + ': tilelook.js after themes.js');
	assert.ok(after('settings', 'themes.js', 'themelist.js'));
	const background = loadBackground();
	assert.equal(background.QDThemes.BUILTIN, undefined, 'the background page builds no built-in theme');
	assert.equal(background.QDThemes.paintTile, undefined, 'and has no tile drawing');
});

test('the built-in themes carry the names QDThemes knows them by, so a user\'s theme can\'t take one where the list isn\'t loaded', () => {
	assert.deepEqual(plain(ThemeList.BUILTIN.map(theme => [theme.id, theme.name])), plain(Object.entries(Themes.BUILTIN_NAMES)));
	assert.ok(Object.isFrozen(Themes.BUILTIN_NAMES));
	const background = loadBackground();
	assert.deepEqual(plain(background.QDThemes.cleanList(ThemeList.BUILTIN.map(theme => ({ name: theme.name.toUpperCase(), style: {} })))), [], 'not as saved themes');
});

// Classic's values that the tests below expect a bad value to be replaced by
const CLASSIC_MARGIN = 4, CLASSIC_BORDER_COLOR = '#333333', CLASSIC_FONT = 'Arial, Verdana, Sans-serif', CLASSIC_PAGE_COLOR = '#3c4048';
// The largest blur a tile may have (normalize clamps to it)
const MAX_BLUR = 40;

test('the built-in themes: Classic first, as the normalized CLASSIC style; each valid and with its own id', () => {
	assert.deepEqual(plain(ThemeList.BUILTIN.map(theme => theme.name)), BUILTIN_THEMES);
	assert.equal(new Set(ThemeList.BUILTIN.map(theme => theme.id)).size, ThemeList.BUILTIN.length);
	for (const theme of ThemeList.BUILTIN) assert.deepEqual(plain(Themes.normalize(theme.style)), plain(theme.style), theme.name);
	assert.deepEqual(plain(CLASSIC.style), plain(Themes.normalize(Themes.CLASSIC)));
	assert.ok(Themes.equal(Themes.CLASSIC, {}), 'an empty style is Classic');
});

test('numbers are clamped to their range and rounded to their step', () => {
	const cells = normalizedCells({ grid: { cells: { blur: 999, margin: '7', opacity: 0.333, titleFontSize: 10.3, borderRadius: -5, shadow: 1.6 } } });
	assert.equal(cells.blur, MAX_BLUR);
	assert.equal(cells.margin, 7);
	assert.equal(cells.opacity, 0.33);
	assert.equal(cells.titleFontSize, 10.5);
	assert.equal(cells.borderRadius, 0);
	assert.equal(cells.shadow, 2);
	assert.equal(normalizedCells({ grid: { cells: { blur: 'x', margin: '', opacity: NaN } } }).margin, CLASSIC_MARGIN, 'not a number: the Classic value');
});

test('colours, switches and fonts: valid values kept, others replaced by Classic', () => {
	const cells = normalizedCells({ grid: { cells: { titleColor: '#AABBCC', borderColor: 'red', backgroundColor: null, titleBackgroundColor: 'nope', title: 'yes', titleBold: true,
		titleFont: 'Georgia, "Times New Roman", serif' } } });
	assert.equal(cells.titleColor, '#aabbcc');
	assert.equal(cells.borderColor, CLASSIC_BORDER_COLOR);
	assert.equal(cells.backgroundColor, null, 'null is allowed where a colour is optional');
	assert.equal(cells.titleBackgroundColor, null);
	assert.equal(cells.title, true);
	assert.equal(cells.titleBold, true);
	assert.equal(cells.titleFont, 'Georgia, "Times New Roman", serif');
	assert.equal(normalizedCells({ grid: { cells: { titleFont: 'x;} body{display:none' } } }).titleFont, CLASSIC_FONT);
	const normalizedFont = titleFont => normalizedCells({ grid: { cells: { titleFont } } }).titleFont;
	for (const font of ['Arial', '\'Segoe UI\', "Noto Sans", sans-serif', 'system-ui, -apple-system'])
		assert.equal(normalizedFont(font), font, font);
	// A quote without its pair takes the rest of the title's style rule as its text
	for (const font of ['Arial", x', '\'Arial', '"Arial\'', '"a"b"', '"Times, serif"', '', 'a'.repeat(201)])
		assert.equal(normalizedFont(font), CLASSIC_FONT, font);
	assert.equal(plain(Themes.normalize({ backgroundColor: null })).backgroundColor, CLASSIC_PAGE_COLOR, 'the page colour is required');
});

test('gradients only: no url() or other function that names a picture, no quotes, nothing that ends a CSS declaration', () => {
	const normalizedGradient = value => Themes.normalize({ backgroundGradient: value }).backgroundGradient;
	assert.equal(normalizedGradient('linear-gradient(red, blue)'), 'linear-gradient(red, blue)');
	assert.equal(normalizedGradient(' repeating-radial-gradient(red, blue) '), 'repeating-radial-gradient(red, blue)');
	assert.equal(normalizedGradient(null), null);
	const TOO_LONG = 'linear-gradient(' + 'a'.repeat(2000) + ')';
	for (const bad of ['linear-gradient(red, blue), url(https://evil.example/x.png)', 'linear-gradient(red, blue); color: red', 'url(x.png)', 'red', 'linear-gradient(red, blue) }', TOO_LONG])
		assert.equal(normalizedGradient(bad), null, bad);
	// The colours and sizes a gradient is written with
	const WITH_COLOUR_FUNCTIONS = 'conic-gradient(from 45deg at calc(50% + 10px) 50%, rgb(0 0 0 / 50%), hsla(120, 50%, 50%, .5), oklch(70% 0.1 200), color-mix(in srgb, red, blue), light-dark(#fff, #000))';
	assert.equal(normalizedGradient(WITH_COLOUR_FUNCTIONS), WITH_COLOUR_FUNCTIONS);
	for (const theme of ThemeList.BUILTIN) assert.equal(normalizedGradient(theme.style.backgroundGradient), theme.style.backgroundGradient || null, theme.name);
	for (const font of ThemeList.FONTS) assert.equal(Themes.normalize({ grid: { cells: { titleFont: font.value } } }).grid.cells.titleFont, font.value, font.label);
	// Pictures on another server without url(): the dial would ask that server on every new tab
	const OUTSIDE_PICTURES = ['image-set("https://evil.example/x.png" 1x)', '-webkit-image-set("https://evil.example/x.png" 1x)', 'image("https://evil.example/x.png")',
		'image-set(\'https://evil.example/x.png\' 1x)', 'cross-fade(linear-gradient(red, blue), "https://evil.example/x.png")', 'image-set(linear-gradient(red, blue) 1x)',
		'element(#Grid)', 'paint(worklet)', 'var(--picture)', 'IMAGE-SET(x)', 'image-set/**/(x)', '(red)'];
	for (const picture of OUTSIDE_PICTURES)
		for (const bad of ['linear-gradient(red, blue), ' + picture, 'linear-gradient(red, ' + picture + ')'])
			assert.equal(normalizedGradient(bad), null, bad);
});

test('extract and apply touch the style only; unknown keys are dropped', () => {
	const settings = { backgroundImage: 'url(x)', grid: { rows: 3, root: 'Dial', cells: { margin: 9, previewWidth: 1200 } }, backgroundColor: '#010203' };
	const style = plain(Themes.extract(settings));
	assert.equal(style.grid.rows, undefined);
	assert.equal(style.grid.cells.previewWidth, undefined);
	assert.equal(style.backgroundImage, undefined);
	assert.equal(style.grid.cells.margin, 9);
	Themes.apply(settings, ANORI.style);
	assert.equal(settings.grid.rows, 3);
	assert.equal(settings.grid.root, 'Dial');
	assert.equal(settings.backgroundImage, 'url(x)');
	assert.equal(settings.accentColor, '#00794a');
	assert.ok(Themes.equal(Themes.extract(settings), ANORI.style));
});

test('complete adds the style keys older settings lack, once', () => {
	const settings = { backgroundColor: '#000000', grid: { cells: { margin: 2 } } };
	assert.equal(Themes.complete(settings), true);
	assert.equal(settings.grid.cells.margin, 2);
	assert.equal(settings.grid.cells.hoverEffect, Themes.HoverEffect.instant);
	assert.equal(settings.grid.cells.clickEffect, Themes.ClickEffect.none, 'no click effect for settings from before 0.8.0');
	assert.equal(settings.accentColor, null);
	assert.equal(Themes.complete(settings), false);
});

test('choices from a list (hover effect, click effect, title position, shadow) accept just the listed values', () => {
	const choices = { hoverEffect: Themes.HoverEffect, clickEffect: Themes.ClickEffect, titlePosition: Themes.TitlePosition, shadow: Themes.Shadow };
	for (const [key, list] of Object.entries(choices)) {
		const values = Object.values(list), highest = Math.max(...values);
		for (const value of values) assert.equal(normalizedCells({ grid: { cells: { [key]: value } } })[key], value, key + ' ' + value);
		assert.equal(normalizedCells({ grid: { cells: { [key]: highest + 1 } } })[key], highest, key + ': above the list, its last value');
	}
});

test('grid lines: off by default, kept in their limits, and filled in for styles and theme files that have none', () => {
	const GridLines = Themes.GridLines, LineStyle = Themes.LineStyle;
	const normalizedLines = lines => plain(Themes.normalize({ grid: { lines } })).grid.lines;
	const CLASSIC_LINES = { show: GridLines.never, style: LineStyle.solid, color: '#ffffff', width: 1, opacity: 0.3, frame: false };
	assert.deepEqual(normalizedLines(undefined), CLASSIC_LINES, 'a style without lines: Classic\'s, which show none');
	for (const theme of ThemeList.BUILTIN) assert.equal(theme.style.grid.lines.show, GridLines.never, theme.name + ' shows no lines');
	const kept = { show: GridLines.whileDragging, style: LineStyle.dotted, color: '#AA0000', width: 3, opacity: 0.55, frame: true };
	assert.deepEqual(normalizedLines(kept), Object.assign({}, kept, { color: '#aa0000' }));
	const limited = normalizedLines({ show: 7, style: -1, color: 'red; x', width: 99, opacity: 2, frame: 'yes' });
	assert.deepEqual(limited, { show: GridLines.whileDragging, style: LineStyle.solid, color: CLASSIC_LINES.color, width: Themes.LINE_MAX_WIDTH, opacity: 1, frame: false });
	assert.equal(normalizedLines({ width: 0 }).width, 1, 'a line is at least 1 px wide');
	const oldFile = Themes.fromFile({ format: 'quickdial-ng-theme', version: 1, name: 'Before grid lines', style: { grid: { cells: { margin: 6 } } } });
	assert.deepEqual(plain(oldFile.style.grid.lines), CLASSIC_LINES, 'a theme file from before grid lines');
	const settings = { grid: { cells: {} } };
	assert.equal(Themes.complete(settings), true);
	assert.deepEqual(plain(settings.grid.lines), CLASSIC_LINES, 'stored settings from before grid lines');
	assert.ok(!Themes.equal({ grid: { lines: { show: GridLines.always } } }, {}), 'lines that show make the style differ from Classic');
});

test('lineBorder: the CSS border of a grid line', () => {
	const LineStyle = Themes.LineStyle, line = { width: 2, color: '#ff8000', opacity: 0.5 };
	assert.equal(Themes.lineBorder(Object.assign({ style: LineStyle.solid }, line)), '2px solid rgba(255, 128, 0, 0.5)');
	assert.equal(Themes.lineBorder(Object.assign({ style: LineStyle.dashed }, line)), '2px dashed rgba(255, 128, 0, 0.5)');
	assert.equal(Themes.lineBorder(Object.assign({ style: String(LineStyle.dotted) }, line, { opacity: 1 })), '2px dotted #ff8000', 'a form value works too');
	assert.equal(Themes.lineBorder(Object.assign({ style: 9 }, line)), '2px solid rgba(255, 128, 0, 0.5)', 'an unknown style: solid');
});

test('the hover transform: lift and grow move the tile, the others don\'t', () => {
	const HoverEffect = Themes.HoverEffect;
	assert.match(Themes.hoverTransform(HoverEffect.lift), /translateY\(-\d+px\)/);
	assert.match(Themes.hoverTransform(HoverEffect.grow), /scale\(1\.\d+\)/);
	assert.equal(Themes.hoverTransform(HoverEffect.smooth), '');
	assert.equal(Themes.hoverTransform(HoverEffect.instant), '');
	assert.equal(Themes.hoverTransform(String(HoverEffect.grow)), Themes.hoverTransform(HoverEffect.grow), 'a form value works too');
});

test('click effects: one of the listed ones, with CSS for each and none for None', () => {
	const ClickEffect = Themes.ClickEffect;
	const TILE_SELECTOR = '.qd-tile';
	const EFFECT_COLOR = '#33ccff';
	assert.equal(normalizedCells({ grid: { cells: { clickEffect: 9 } } }).clickEffect, ClickEffect.ring, 'above the range: the last one');
	assert.equal(normalizedCells({ grid: { cells: { clickEffect: 'ripple' } } }).clickEffect, ClickEffect.none, 'not a number: none');
	assert.deepEqual(plain(TileLook.clickEffectRules(TILE_SELECTOR, ClickEffect.none, EFFECT_COLOR)), []);
	for (const [name, effect] of Object.entries(ClickEffect)) {
		if (effect === ClickEffect.none) continue;
		const css = plain(TileLook.clickEffectRules(TILE_SELECTOR, effect, EFFECT_COLOR)).join('\n');
		assert.match(css, /@keyframes qd-click-/, name);
		assert.ok(css.includes(TILE_SELECTOR + '.is-clicked'), name);
		const reducedMotionRule = (css.match(/@media \(prefers-reduced-motion: reduce\).*/) || [''])[0];
		if (effect === ClickEffect.flash) assert.equal(reducedMotionRule, '', 'flash: nothing moves, the same with reduced motion');
		else assert.match(reducedMotionRule, /qd-click-flash|qd-click-ring-fade/, name + ': with reduced motion, a flash or a fade instead');
	}
	assert.ok(plain(TileLook.clickEffectRules(TILE_SELECTOR, ClickEffect.ripple, EFFECT_COLOR)).join('').includes(EFFECT_COLOR), 'the ripple has the given colour');
});

test('theme files round-trip; descriptions and names are cleaned', () => {
	const MAX_NAME_LENGTH = 60;
	for (const theme of ThemeList.BUILTIN) {
		const readBack = Themes.fromFile(JSON.parse(JSON.stringify(Themes.toFile(theme))));
		assert.equal(readBack.name, theme.name);
		assert.ok(Themes.equal(readBack.style, theme.style), theme.name);
	}
	const themeFile = Themes.toFile({ name: ' Line\nbreak ' + 'x'.repeat(80), description: 'a\tb', style: {} });
	assert.equal(themeFile.format, 'quickdial-ng-theme');
	assert.equal(themeFile.version, 1);
	assert.equal(themeFile.name.length, MAX_NAME_LENGTH);
	assert.ok(themeFile.name.startsWith('Line break'));
	assert.equal(themeFile.description, 'a b');
});

test('fromFile says what is wrong with a file (the key of the text Settings shows)', () => {
	const errorKeyFor = data => { try { Themes.fromFile(data); return 'no error'; } catch (e) { return e.message; } };
	assert.equal(errorKeyFor({ format: 'quickdial-ng', settings: {} }), 'themeFileIsBackup');
	assert.equal(errorKeyFor({ hello: 1 }), 'themeFileInvalid');
	assert.equal(errorKeyFor(null), 'themeFileInvalid');
	assert.equal(errorKeyFor({ format: 'quickdial-ng-theme', version: 2, name: 'x', style: {} }), 'themeFileNewer');
	assert.equal(errorKeyFor({ format: 'quickdial-ng-theme', version: 1, name: '  ', style: {} }), 'themeFileNoName');
	assert.equal(errorKeyFor({ format: 'quickdial-ng-theme', version: 1, name: 'x', style: 'red' }), 'themeFileInvalid');
});

test('a theme file with __proto__ or constructor keys changes nothing outside its style', () => {
	const POLLUTED_KEY = 'polluted', TILE_MARGIN = 7;
	const fileText = JSON.stringify({ format: 'quickdial-ng-theme', version: 1, name: 'Sneaky', style: {
		grid: { cells: { margin: TILE_MARGIN, constructor: { prototype: { [POLLUTED_KEY]: true } } } } } })
		.replace('"grid"', `"__proto__": { "${POLLUTED_KEY}": true }, "grid"`);
	const readBack = Themes.fromFile(JSON.parse(fileText));
	assert.equal(readBack.style.grid.cells.margin, TILE_MARGIN, 'the valid values are kept');
	assert.ok(!(POLLUTED_KEY in readBack.style) && !(POLLUTED_KEY in readBack.style.grid.cells), 'nothing reaches the prototypes');
});

test('cleanList keeps valid custom themes once; built-in names and broken entries go', () => {
	assert.deepEqual(plain(Themes.cleanList('nope')), []);
	const list = Themes.cleanList([{ name: 'Mine', style: {} }, { name: ' mine ', style: {} }, { name: 'classic', style: {} }, { name: 'ANORI', style: {} }, { nameless: true }, null,
		{ name: 'Other', style: { grid: { cells: { blur: 5 } } } }]);
	assert.deepEqual(plain(list.map(theme => theme.name)), ['Mine', 'Other']);
	assert.equal(list[1].style.grid.cells.blur, 5);
	assert.ok(Themes.isBuiltinName(' anori '));
	assert.ok(!Themes.isBuiltinName('Mine'));
});

test('file names', () => {
	assert.equal(Themes.fileName('My Theme!'), 'quickdial-ng-theme-my-theme.json');
	assert.equal(Themes.fileName('!!!'), 'quickdial-ng-theme-custom.json');
	assert.equal(Themes.fileName(''), 'quickdial-ng-theme-custom.json');
});

test('CSS helpers: rgba, background layers, shadows', () => {
	assert.equal(Themes.rgba('#ff8000', 0.5), 'rgba(255, 128, 0, 0.5)');
	assert.equal(Themes.rgba('#ff8000', 1), '#ff8000');
	assert.equal(Themes.rgba('#ff8000'), '#ff8000');
	assert.equal(Themes.rgba(null, 0.5), 'transparent');
	assert.equal(Themes.rgba('#000000', -1), 'rgba(0, 0, 0, 0)');
	assert.equal(Themes.background(null, null), 'none');
	assert.equal(Themes.background('url(a.png)', 'linear-gradient(red, blue)'), 'url(a.png), linear-gradient(red, blue)', 'the picture lies on top');
	assert.equal(Themes.background(null, 'linear-gradient(red, blue)'), 'linear-gradient(red, blue)');
	assert.equal(Themes.shadow(0), 'none');
	assert.match(Themes.shadow(1), /^0 2px 8px/);
	assert.match(Themes.shadow('2'), /^0 10px 28px/);
	assert.equal(Themes.shadow(9), 'none');
});
