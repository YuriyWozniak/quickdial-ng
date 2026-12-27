// Quick Dial NG — themes: the look of the dial in one object, separate from the layout.
// A theme holds the background colour (and an optional CSS gradient), the accent colour of the
// dialogs, the page margin, the lines between the cells and every tile and title style. It never holds the number of rows and
// columns, the tile shape, the background picture or any behaviour, so applying one keeps the grid.
// This file holds what every page needs: the style's keys and checks, theme files, the names of the built-in themes and
// the CSS values of a style. Loaded by the background page (defaults, stored themes), the dial, the Settings page and the
// Properties page, always after common.js (QDCommon). What only some pages need has its own file:
//   js/tilelook.js    a tile drawn and its click effect on a page (QDTileLook): the dial, Settings and Properties
//   js/themelist.js   the built-in themes and the title fonts (QDThemeList): Settings only
/* exported QDThemes */
// eslint-disable-next-line no-var -- a window property: the background page, Settings and the tests use it
var QDThemes = (function(){
	'use strict';

	// The values of the style settings that are a choice from a list
	// What a tile does under the pointer (grid.cells.hoverEffect): its styles change at once or smoothly, and then may lift or grow
	const HoverEffect = Object.freeze({ instant: 0, smooth: 1, lift: 2, grow: 3 });
	// What a tile does when it is clicked (grid.cells.clickEffect); see clickEffectRules
	const ClickEffect = Object.freeze({ none: 0, press: 1, bounce: 2, ripple: 3, flash: 4, ring: 5 });
	// Where the title is (grid.cells.titlePosition): under the picture, or over its bottom edge
	const TitlePosition = Object.freeze({ below: 0, over: 1 });
	// The tile shadow (grid.cells.shadow, shadowHover); see shadow()
	const Shadow = Object.freeze({ none: 0, soft: 1, strong: 2 });
	// When the lines between the grid's cells show (grid.lines.show): never, always, or only while a tile is dragged
	const GridLines = Object.freeze({ never: 0, always: 1, whileDragging: 2 });
	// How those lines are drawn (grid.lines.style); LINE_STYLES has the CSS border style of each
	const LineStyle = Object.freeze({ solid: 0, dashed: 1, dotted: 2 });
	const LINE_STYLES = ['solid', 'dashed', 'dotted'];
	// px: the widest grid line. Classic's tiles keep 5 px from each cell edge (cells.margin and a 1 px gap), so a line
	// up to this wide, centred on the edge, stays clear of them.
	const LINE_MAX_WIDTH = 8;
	const last = list => Math.max(...Object.values(list)); // the highest value of one of these lists

	// Every style key with its Classic value (the defaults of a new install).
	// The shape mirrors the settings object, so extract/apply can walk both together.
	const CLASSIC = {
		backgroundColor: '#3c4048',
		backgroundGradient: null,
		accentColor: null,
		grid: {
			margin: 10,
			// The lines between the cells, drawn under the tiles; frame: around the grid too
			lines: {
				show: GridLines.never,
				style: LineStyle.solid,
				color: '#ffffff',
				width: 1,
				opacity: .3,
				frame: false
			},
			cells: {
				margin: 4,
				marginHover: 4,
				opacity: 1,
				opacityHover: 1,
				backgroundColor: null,
				backgroundColorHover: null,
				backgroundOpacity: 1,
				backgroundOpacityHover: 1,
				blur: 0,
				blurHover: 0,
				shadow: Shadow.none,
				shadowHover: Shadow.none,
				hoverEffect: HoverEffect.instant,
				clickEffect: ClickEffect.none,
				borderColor: '#333333',
				borderColorHover: '#a9a9a9',
				borderRadius: 4,
				borderRadiusHover: 4,
				borderSize: 1,
				borderSizeHover: 1,
				title: true,
				titleHover: true,
				titleHeight: 16,
				titleHeightHover: 16,
				titleFontSize: 10,
				titleFontSizeHover: 10,
				titleFont: 'Arial, Verdana, Sans-serif',
				titleBold: false,
				titlePosition: TitlePosition.below,
				titleColor: '#ffffff',
				titleColorHover: '#33ccff',
				titleBackgroundColor: null,
				titleBackgroundColorHover: null,
				titleBackgroundOpacity: 1,
				titleBackgroundOpacityHover: 1,
				titleBorderSize: 1,
				titleBorderSizeHover: 1
			}
		}
	};

	// What each value may be. Imported themes go through these checks, because the values end up in CSS text.
	// [min, max, step]: number; 'color' / 'color?': #rrggbb (or null); 'bool'; 'font'; 'gradient'
	const RULES = {
		backgroundColor: 'color', backgroundGradient: 'gradient', accentColor: 'color?',
		'grid.margin': [0, 200, 1],
		'lines.show': [0, last(GridLines), 1], 'lines.style': [0, last(LineStyle), 1], 'lines.color': 'color',
		'lines.width': [1, LINE_MAX_WIDTH, 1], 'lines.opacity': [0, 1, .01], 'lines.frame': 'bool',
		margin: [0, 100, 1], marginHover: [0, 100, 1],
		opacity: [0, 1, .01], opacityHover: [0, 1, .01],
		'cells.backgroundColor': 'color?', 'cells.backgroundColorHover': 'color?',
		backgroundOpacity: [0, 1, .01], backgroundOpacityHover: [0, 1, .01],
		blur: [0, 40, 1], blurHover: [0, 40, 1],
		shadow: [0, last(Shadow), 1], shadowHover: [0, last(Shadow), 1], hoverEffect: [0, last(HoverEffect), 1], clickEffect: [0, last(ClickEffect), 1],
		borderColor: 'color', borderColorHover: 'color',
		borderRadius: [0, 200, 1], borderRadiusHover: [0, 200, 1],
		borderSize: [0, 20, 1], borderSizeHover: [0, 20, 1],
		title: 'bool', titleHover: 'bool',
		titleHeight: [0, 100, 1], titleHeightHover: [0, 100, 1],
		titleFontSize: [1, 72, .5], titleFontSizeHover: [1, 72, .5],
		titleFont: 'font', titleBold: 'bool', titlePosition: [0, last(TitlePosition), 1],
		titleColor: 'color', titleColorHover: 'color',
		titleBackgroundColor: 'color?', titleBackgroundColorHover: 'color?',
		titleBackgroundOpacity: [0, 1, .01], titleBackgroundOpacityHover: [0, 1, .01],
		titleBorderSize: [0, 20, 1], titleBorderSizeHover: [0, 20, 1]
	};
	function rule(path){ // most specific name first: "grid.cells.backgroundColor" -> "cells.backgroundColor" -> "backgroundColor"
		const parts = path.split('.');
		for(let i = 0; i < parts.length; i++){
			const found = RULES[parts.slice(i).join('.')];
			if(found !== undefined) return found;
		}
		return null;
	}

	// Font names, each plain or in quotes. A quote without its pair would take the rest of the title's style rule as its text
	const FONT = /^(?:[\w\s,-]|"[\w\s-]*"|'[\w\s-]*')+$/, FONT_MAX_LENGTH = 200;
	const GRADIENT = /^\s*(repeating-)?(linear|radial|conic)-gradient\(/i;
	function cleanNumber(range, value, fallback){ // a number in its range ([min, max, step]), rounded to its step; text that is a number counts
		const [min, max, step] = range, number = QDCommon.toNumber(value);
		if(number === null) return fallback;
		return +(Math.round(Math.min(max, Math.max(min, number)) / step) * step).toFixed(2);
	}
	const GRADIENT_MAX_LENGTH = 2000, NOT_IN_A_GRADIENT = /url\s*\(|[;{}<>\\"']/i; // no url() and no quoted address (no outside requests), nothing that could end the CSS declaration
	// A gradient holds only gradients, colours and sizes. Every other function is refused, whatever it is called:
	// image-set("https://...") names a picture on another server without url(), and CSS may get more of the kind.
	const IN_A_GRADIENT = /^(?:(?:repeating-)?(?:linear|radial|conic)-gradient|rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix|light-dark|calc|min|max|clamp)\($/i;
	const FUNCTION_START = /[\w-]*\(/g; // each "(" with the name before it; a "(" without a name matches as "("
	const hasOnlyGradientFunctions = value => value.match(FUNCTION_START).every(start => IN_A_GRADIENT.test(start));
	const isText = (value, pattern) => typeof value == 'string' && pattern.test(value);
	const CLEANERS = { // by kind of value: (value, fallback) => a valid value, or the fallback
		'color': (value, fallback) => isText(value, QDCommon.HEX_COLOR) ? value.toLowerCase() : fallback,
		'color?': (value, fallback) => value === null ? null : CLEANERS.color(value, fallback),
		'bool': (value, fallback) => typeof value == 'boolean' ? value : fallback,
		'font': (value, fallback) => isText(value, FONT) && value.length <= FONT_MAX_LENGTH ? value.trim() : fallback,
		'gradient': (value, fallback) => {
			if(value === null) return null;
			const isGradient = isText(value, GRADIENT) && value.length <= GRADIENT_MAX_LENGTH && !NOT_IN_A_GRADIENT.test(value) && hasOnlyGradientFunctions(value);
			return isGradient ? value.trim() : fallback;
		}
	};
	function clean(valueRule, value, fallback){ // a valid value, or the fallback
		if(Array.isArray(valueRule)) return cleanNumber(valueRule, value, fallback);
		return Object.hasOwn(CLEANERS, valueRule) ? CLEANERS[valueRule](value, fallback) : fallback;
	}

	// Calls visit(path, classicValue) for every style key ("grid.cells.margin", 4). The paths are CLASSIC's, never a
	// file's: a style's own keys are read only by these paths (QDCommon.getPath, setPath)
	function walk(shape, prefix, visit){
		for(const key in shape){
			const path = prefix ? prefix + '.' + key : key;
			if(shape[key] && typeof shape[key] == 'object') walk(shape[key], path, visit);
			else visit(path, shape[key]);
		}
	}
	const { getPath, setPath } = QDCommon;

	// A complete, valid style: values from `style` where they pass the checks, Classic values elsewhere
	function normalize(style){
		const out = {};
		walk(CLASSIC, '', (path, def) => { setPath(out, path, clean(rule(path), getPath(style, path), def)); });
		return out;
	}
	// The style part of a settings object
	function extract(settings){ return normalize(settings); }
	// Writes a style into a settings object (layout and behaviour stay as they are)
	function apply(settings, style){
		style = normalize(style);
		walk(CLASSIC, '', path => { setPath(settings, path, getPath(style, path)); });
		return settings;
	}
	// A style as text, the same for styles that look the same: compare these to compare styles (Settings keeps
	// each theme card's text, so the form is compared with every card without normalizing every theme again)
	function serialize(style){ return JSON.stringify(normalize(style)); }
	function equal(first, second){ return serialize(first) === serialize(second); }
	// Fills in style keys a settings object doesn't have yet (settings from older versions); returns true if any was added
	function complete(settings){
		let added = false;
		walk(CLASSIC, '', (path, def) => { if(getPath(settings, path) === undefined){ setPath(settings, path, def); added = true; } });
		return added;
	}

	// ---------- built-in themes ----------
	// The names of the built-in themes, by id, in the order Settings lists them. A name is the theme's identity: the
	// user's own themes can't take it (cleanList). The themes themselves are js/themelist.js (Settings only).
	const BUILTIN_NAMES = Object.freeze({ classic: 'Classic', anori: 'Anori', plum: 'Plum', desktop: 'Desktop', dusk: 'Dusk', 'retro-pc': 'Retro PC',
		'retro-mono': 'Retro Mono' });

	// ---------- theme files ----------
	const FILE_FORMAT = 'quickdial-ng-theme';
	const FILE_VERSION = 1; // the newest theme file version this code reads
	const NAME_MAX_LENGTH = 60;
	const DESCRIPTION_MAX_LENGTH = 300;
	// eslint-disable-next-line no-control-regex -- control characters are what it removes
	function cleanText(text, max){ return typeof text == 'string' ? text.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max) : ''; }
	// { name, description, style } -> the object saved as a .json file
	function toFile(theme){
		return { format: FILE_FORMAT, version: FILE_VERSION, name: cleanText(theme.name, NAME_MAX_LENGTH),
			description: cleanText(theme.description, DESCRIPTION_MAX_LENGTH), style: normalize(theme.style) };
	}
	// Parsed .json -> { name, description, style }. A file it can't take throws an Error whose message is the key
	// of the text that tells the user why (themes.js doesn't read the language files; Settings shows the text).
	function fromFile(data){
		if(!data || typeof data != 'object' || data.format != FILE_FORMAT || !data.style || typeof data.style != 'object'){
			throw new Error(data && data.format == QDCommon.BACKUP_FORMAT ? 'themeFileIsBackup' : 'themeFileInvalid');
		}
		if(data.version > FILE_VERSION) throw new Error('themeFileNewer');
		const name = cleanText(data.name, NAME_MAX_LENGTH);
		if(!name) throw new Error('themeFileNoName');
		return { name: name, description: cleanText(data.description, DESCRIPTION_MAX_LENGTH), style: normalize(data.style) };
	}
	// Saved custom themes: [{ name, description, style }], invalid entries dropped
	function cleanList(list){
		if(!Array.isArray(list)) return [];
		const out = [], seen = {};
		list.forEach(theme => {
			try { theme = fromFile({ format: FILE_FORMAT, version: FILE_VERSION, name: theme.name, description: theme.description, style: theme.style }); } catch(e){ return; }
			const key = theme.name.toLowerCase();
			if(seen[key] || isBuiltinName(theme.name)) return;
			seen[key] = true;
			out.push(theme);
		});
		return out;
	}
	function isBuiltinName(name){ return Object.values(BUILTIN_NAMES).some(builtin => builtin.toLowerCase() == String(name).trim().toLowerCase()); }
	function fileName(name){ return FILE_FORMAT + '-' + (String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'custom') + '.json'; }

	// ---------- CSS values ----------
	function rgba(hex, opacity){ // '#rrggbb' + 0..1 -> CSS colour; null -> transparent
		if(!hex) return 'transparent';
		if(opacity === undefined || opacity >= 1) return hex;
		const rgb = parseInt(hex.slice(1), 16);
		return 'rgba(' + (rgb >> 16 & 255) + ', ' + (rgb >> 8 & 255) + ', ' + (rgb & 255) + ', ' + Math.max(0, opacity) + ')';
	}
	function background(picture, gradient){ // the picture lies on top of the theme's gradient
		const layers = [picture, gradient].filter(v => v);
		return layers.length ? layers.join(', ') : 'none';
	}
	function lineBorder(lines){ // grid.lines -> the CSS border of one line: '1px dashed rgba(255, 255, 255, 0.3)'
		return lines.width + 'px ' + (LINE_STYLES[+lines.style] || LINE_STYLES[LineStyle.solid]) + ' ' + rgba(lines.color, lines.opacity);
	}
	function shadow(level){ // level: Shadow; the CSS box-shadow of each, in their order
		return ['none', '0 2px 8px rgba(0, 0, 0, .28)', '0 10px 28px rgba(0, 0, 0, .45), 0 2px 6px rgba(0, 0, 0, .25)'][+level] || 'none';
	}

	// ---------- hover effect ----------
	// The CSS transform of a hovered tile, or '' (the dial and the Settings preview)
	function hoverTransform(effect){
		return { [HoverEffect.lift]: 'translateY(-4px)', [HoverEffect.grow]: 'scale(1.04)' }[+effect] || '';
	}

	return {
		CLASSIC: CLASSIC, BUILTIN_NAMES: BUILTIN_NAMES, HoverEffect: HoverEffect, ClickEffect: ClickEffect, TitlePosition: TitlePosition, Shadow: Shadow,
		GridLines: GridLines, LineStyle: LineStyle, LINE_MAX_WIDTH: LINE_MAX_WIDTH, FILE_FORMAT: FILE_FORMAT, NAME_MAX_LENGTH: NAME_MAX_LENGTH,
		normalize: normalize, extract: extract, apply: apply, serialize: serialize, equal: equal, complete: complete,
		toFile: toFile, fromFile: fromFile, cleanList: cleanList, isBuiltinName: isBuiltinName, fileName: fileName,
		rgba: rgba, background: background, lineBorder: lineBorder, shadow: shadow, hoverTransform: hoverTransform
	};
})();
