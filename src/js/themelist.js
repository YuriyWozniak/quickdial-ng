// Quick Dial NG — the built-in themes and the fonts offered for tile titles: the lists the Settings page offers (the
// Themes tab, the title font of the Tiles tab). Loaded by the Settings page only, after common.js and themes.js; the
// background page and the dial don't need them (the names a user's theme can't take are QDThemes.BUILTIN_NAMES).
/* exported QDThemeList */
// eslint-disable-next-line no-var -- a window property: the Settings page's scripts and the tests use it
var QDThemeList = (function(){
	'use strict';
	const { CLASSIC, HoverEffect, TitlePosition, Shadow, BUILTIN_NAMES: NAMES, normalize } = QDThemes;

	// ---------- built-in themes ----------
	// `name` is the theme's identity (QDThemes.BUILTIN_NAMES: saved themes can't take it, theme files carry it); what the
	// user sees are the texts under nameKey and descriptionKey in the language files. suggestsIcons: the theme is drawn for
	// icon pictures, so Settings offers site icons for new tiles when it is used (the tiles' pictures stay as they are).
	const BUILTIN = [
		{ id: 'classic', builtin: true, name: NAMES.classic, nameKey: 'themeClassicName',
			descriptionKey: 'themeClassicDescription',
			style: normalize(CLASSIC) },
		{ id: 'anori', builtin: true, name: NAMES.anori, nameKey: 'themeAnoriName',
			descriptionKey: 'themeAnoriDescription',
			style: normalize({
				backgroundColor: '#06140d',
				backgroundGradient: 'radial-gradient(ellipse at 18% 12%, rgba(22, 151, 101, .38), transparent 55%), radial-gradient(ellipse at 85% 95%, rgba(0, 121, 73, .30), transparent 55%), linear-gradient(160deg, #0b2a1c 0%, #04110b 100%)',
				accentColor: '#00794a',
				grid: {
					margin: 24,
					cells: {
						margin: 8, marginHover: 8,
						opacity: 1, opacityHover: 1,
						backgroundColor: '#ffffff', backgroundColorHover: '#ffffff',
						backgroundOpacity: .06, backgroundOpacityHover: .12,
						blur: 14, blurHover: 18,
						shadow: Shadow.soft, shadowHover: Shadow.strong, hoverEffect: HoverEffect.lift,
						borderColor: '#2c5a45', borderColorHover: '#56c792',
						borderRadius: 14, borderRadiusHover: 14,
						borderSize: 1, borderSizeHover: 1,
						title: true, titleHover: true,
						titleHeight: 26, titleHeightHover: 26,
						titleFontSize: 9.5, titleFontSizeHover: 9.5,
						titleFont: 'system-ui, "Segoe UI", sans-serif', titleBold: false, titlePosition: TitlePosition.over,
						titleColor: '#e3f1ea', titleColorHover: '#ffffff',
						titleBackgroundColor: '#04110b', titleBackgroundColorHover: '#00794a',
						titleBackgroundOpacity: .78, titleBackgroundOpacityHover: .9,
						titleBorderSize: 0, titleBorderSizeHover: 0
					}
				}
			}) }
	];
	// A style that changes some values of another one (deep, without touching it). The values are this file's own.
	function derive(base, changes){
		const out = JSON.parse(JSON.stringify(base));
		(function merge(target, values){
			for(const key in values){
				if(values[key] && typeof values[key] == 'object') merge(target[key] || (target[key] = {}), values[key]);
				else target[key] = values[key];
			}
		})(out, changes);
		return normalize(out);
	}
	// Icon looks: no tile background or border, the name under the picture. They suit square tiles
	// (Settings › Grid › Tile shape 1 : 1) and icon pictures shown with the "Contain" picture mode (Properties › Fit).
	const ICON_CELLS = {
		margin: 4, marginHover: 4, backgroundColor: null, backgroundColorHover: null, backgroundOpacity: 0, backgroundOpacityHover: 0,
		borderSize: 0, borderSizeHover: 0, borderRadius: 0, borderRadiusHover: 0, titlePosition: TitlePosition.below, titleBorderSize: 0, titleBorderSizeHover: 0
	};
	BUILTIN.push(
		{ id: 'plum', builtin: true, name: NAMES.plum, nameKey: 'themePlumName',
			descriptionKey: 'themePlumDescription',
			style: derive(CLASSIC, {
				backgroundColor: '#251721',
				grid: { margin: 10, cells: {
					margin: 8, marginHover: 8, borderColor: '#a9a9a9', borderColorHover: '#ffffff', borderSize: 2, borderSizeHover: 2,
					borderRadius: 6, borderRadiusHover: 6, titleHeight: 18, titleHeightHover: 18, titleColor: '#ffffff', titleColorHover: '#33ccff',
					titleBackgroundColor: null, titleBackgroundColorHover: null, titleBorderSize: 2, titleBorderSizeHover: 2 } }
			}) },
		{ id: 'desktop', builtin: true, suggestsIcons: true, name: NAMES.desktop, nameKey: 'themeDesktopName',
			descriptionKey: 'themeDesktopDescription',
			style: derive(CLASSIC, {
				backgroundColor: '#0f1b30',
				backgroundGradient: 'radial-gradient(ellipse at 55% 45%, #2c4f7a 0%, #172a4a 55%, #0b1426 100%)',
				accentColor: '#3a72c8',
				grid: { margin: 12, cells: Object.assign({}, ICON_CELLS, {
					backgroundColor: '#ffffff', backgroundColorHover: '#ffffff', backgroundOpacityHover: .16, borderRadius: 8, borderRadiusHover: 8, hoverEffect: HoverEffect.smooth,
					titleHeight: 30, titleHeightHover: 30, titleFontSize: 9.5, titleFontSizeHover: 9.5, titleFont: 'system-ui, "Segoe UI", sans-serif',
					titleColor: '#ffffff', titleColorHover: '#ffffff', titleBackgroundColor: null, titleBackgroundColorHover: '#ffffff', titleBackgroundOpacityHover: .16 }) }
			}) },
		{ id: 'dusk', builtin: true, name: NAMES.dusk, nameKey: 'themeDuskName',
			descriptionKey: 'themeDuskDescription',
			style: derive(BUILTIN[1].style, {
				backgroundColor: '#2a2350',
				backgroundGradient: 'linear-gradient(180deg, #1a2a6c 0%, #6d4a7a 40%, #b46a8f 62%, #fdbb6d 85%, #fdd9a0 100%)',
				accentColor: '#7e57c2',
				grid: { cells: { borderColor: '#ffffff', borderColorHover: '#ffffff', backgroundOpacity: .12, hoverEffect: HoverEffect.grow,
					titleBackgroundColor: '#1b1638', titleBackgroundColorHover: '#7e57c2', titleBackgroundOpacity: .55 } }
			}) },
		{ id: 'retro-pc', builtin: true, suggestsIcons: true, name: NAMES['retro-pc'], nameKey: 'themeRetroPcName',
			descriptionKey: 'themeRetroPcDescription',
			style: derive(CLASSIC, {
				backgroundColor: '#008080',
				accentColor: '#000080',
				grid: { margin: 12, cells: Object.assign({}, ICON_CELLS, {
					titleHeight: 20, titleHeightHover: 20, titleFontSize: 8, titleFontSizeHover: 8, titleFont: 'Tahoma, Verdana, sans-serif',
					titleColor: '#ffffff', titleColorHover: '#ffffff', titleBackgroundColor: null, titleBackgroundColorHover: '#000080', titleBackgroundOpacityHover: 1 }) }
			}) },
		{ id: 'retro-mono', builtin: true, suggestsIcons: true, name: NAMES['retro-mono'], nameKey: 'themeRetroMonoName',
			descriptionKey: 'themeRetroMonoDescription',
			style: derive(CLASSIC, {
				backgroundColor: '#ffffff',
				backgroundGradient: 'repeating-linear-gradient(45deg, rgba(0, 0, 0, .3) 0px, rgba(0, 0, 0, .3) 1px, transparent 1px, transparent 4px), repeating-linear-gradient(-45deg, rgba(0, 0, 0, .3) 0px, rgba(0, 0, 0, .3) 1px, transparent 1px, transparent 4px)',
				accentColor: '#000000',
				grid: { margin: 12, cells: Object.assign({}, ICON_CELLS, {
					titleHeight: 20, titleHeightHover: 20, titleFontSize: 8, titleFontSizeHover: 8, titleFont: 'Verdana, Geneva, sans-serif',
					titleColor: '#000000', titleColorHover: '#ffffff', titleBackgroundColor: '#ffffff', titleBackgroundColorHover: '#000000',
					titleBackgroundOpacity: 1, titleBackgroundOpacityHover: 1 }) }
			}) }
	);

	// Fonts offered for tile titles (any other font stack from an imported theme is kept as "Custom")
	const FONTS = [
		{ label: 'Classic (Arial)', value: 'Arial, Verdana, Sans-serif' },
		{ label: 'System', value: 'system-ui, "Segoe UI", sans-serif' },
		{ label: 'Rounded', value: '"Arial Rounded MT Bold", "Varela Round", Nunito, system-ui, sans-serif' },
		{ label: 'Serif', value: 'Georgia, Cambria, "Times New Roman", serif' },
		{ label: 'Tahoma', value: 'Tahoma, Verdana, sans-serif' },
		{ label: 'Verdana', value: 'Verdana, Geneva, sans-serif' },
		{ label: 'Monospace', value: 'ui-monospace, Consolas, "Cascadia Mono", monospace' }
	];

	return { BUILTIN: BUILTIN, FONTS: FONTS };
})();
