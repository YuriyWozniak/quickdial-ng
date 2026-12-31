// Quick Dial NG — a tile as a page draws it: its click effect (the dial, the Settings preview) and a sample tile drawn
// the way the dial draws it (Settings, Properties). Loaded by those three pages after common.js and themes.js, whose
// QDThemes holds the style values; the background page has no tiles to draw and doesn't load it.
/* exported QDTileLook */
// eslint-disable-next-line no-var -- a window property: the pages' other scripts use it
var QDTileLook = (function(){
	'use strict';
	const { ClickEffect, TitlePosition, rgba, shadow, hoverTransform } = QDThemes;

	// ---------- click effects ----------
	// What a tile does when it is clicked (grid.cells.clickEffect). The dial and the Settings preview use the same
	// rules: clickEffectRules gives the CSS for a tile selector, playClickEffect starts it on one tile. The effect
	// starts on mouse down, so it shows even when the click opens the site in the same tab right away. Unlike the hover
	// effect it is not switched off with reduced motion: it was asked for, and is then shown without movement.
	const CLICK_EFFECT_DURATION = 600; // ms; the longest animation below, plus a little
	// CSS rules (text) for `selector` (the tile: positioned, overflow hidden). color: the effect's colour (#rrggbb).
	function clickEffectRules(selector, effect, color){
		const clicked = selector + '.is-clicked';
		const overlay = clicked + '::after { content: ""; position: absolute; z-index: 2; pointer-events: none; background-color: ' + color + ';';
		const FLASH_KEYFRAMES = '@keyframes qd-click-flash { from { opacity: .5; } to { opacity: 0; } }';
		// With reduced motion (asked for by the system: on Windows, "Show animations" turned off) nothing moves or
		// grows: the ring fades where it is, and the effects that move flash the whole tile instead
		const reducedMotion = +effect == ClickEffect.flash ? [] : +effect == ClickEffect.ring ? [ // one rule per entry (insertRule takes one)
			'@keyframes qd-click-ring-fade { from { outline-color: ' + color + '; } to { outline-color: transparent; } }',
			'@media (prefers-reduced-motion: reduce) { ' + clicked + ' { outline-offset: 2px; animation: qd-click-ring-fade .45s ease-out !important; } }'
		] : [
			'@media (prefers-reduced-motion: reduce) { ' + clicked + ' { animation: none !important; } ' + overlay
				+ ' left: 0; top: 0; width: 100%; height: 100%; margin: 0; border-radius: 0; transform: none; opacity: 0; animation: qd-click-flash .35s ease-out !important; } }'
		];
		const rules = {
			[ClickEffect.press]: [
				'@keyframes qd-click-press { 0% { scale: 1; } 35% { scale: .93; } 100% { scale: 1; } }',
				clicked + ' { animation: qd-click-press .25s ease-out; }'],
			[ClickEffect.bounce]: [
				'@keyframes qd-click-bounce { 0% { scale: 1; } 30% { scale: .9; } 65% { scale: 1.05; } 100% { scale: 1; } }',
				clicked + ' { animation: qd-click-bounce .4s ease-out; }'],
			[ClickEffect.ripple]: [ // a circle from the pointer; JS sets where (--qd-click-x/y) and how big (--qd-click-size)
				'@keyframes qd-click-ripple { from { transform: scale(0); opacity: .45; } to { transform: scale(1); opacity: 0; } }',
				overlay + ' left: var(--qd-click-x, 50%); top: var(--qd-click-y, 50%); width: var(--qd-click-size, 200%); height: var(--qd-click-size, 200%);'
					+ ' margin: calc(var(--qd-click-size, 200%) / -2) 0 0 calc(var(--qd-click-size, 200%) / -2); border-radius: 50%; opacity: 0;'
					+ ' animation: qd-click-ripple .5s ease-out; }'],
			[ClickEffect.flash]: [
				overlay + ' inset: 0; opacity: 0; animation: qd-click-flash .35s ease-out; }'],
			[ClickEffect.ring]: [ // outside the tile: an outline is not clipped by the tile's overflow
				'@keyframes qd-click-ring { from { outline-offset: 0; outline-color: ' + color + '; } to { outline-offset: 10px; outline-color: transparent; } }',
				clicked + ' { outline: 3px solid transparent; animation: qd-click-ring .45s ease-out; }']
		}[+effect];
		if(!rules) return [];
		return [FLASH_KEYFRAMES].concat(rules, reducedMotion);
	}
	// Starts the effect on a tile, again from the start if it is still playing. pointerX, pointerY: the pointer in the viewport
	// (the ripple starts there); left out, the middle of the tile.
	function playClickEffect(tile, pointerX, pointerY){
		const box = tile.getBoundingClientRect();
		const scale = tile.currentCSSZoom; // Settings enlarges itself in a wide window (css/settings.css): box and pointer are in window pixels, the tile's styles aren't
		const width = box.width / scale, height = box.height / scale;
		const left = pointerX === undefined ? width / 2 : (pointerX - box.left) / scale, top = pointerY === undefined ? height / 2 : (pointerY - box.top) / scale;
		const reach = Math.hypot(Math.max(left, width - left), Math.max(top, height - top)); // to the farthest corner
		tile.style.setProperty('--qd-click-x', left + 'px');
		tile.style.setProperty('--qd-click-y', top + 'px');
		tile.style.setProperty('--qd-click-size', 2 * reach + 'px');
		tile.classList.remove('is-clicked');
		void tile.offsetWidth; // a new style pass, so the animation starts over
		tile.classList.add('is-clicked');
		clearTimeout(tile._clickEffectTimer);
		tile._clickEffectTimer = setTimeout(() => { tile.classList.remove('is-clicked'); }, CLICK_EFFECT_DURATION);
	}

	// Draws a sample tile the way the dial would: Settings (the Tiles preview, the theme cards) and the tile in Properties.
	// The tile is a .qd-tile in a .qd-tile-slot (css/page.css) whose last child is its title; the slot is `width` px wide,
	// and gets the height of the tile in the shape `ratio` (height / width), at most `maxHeight` (taller shapes are cut off).
	function paintTile(tile, cells, hover, ratio, width, maxHeight){
		const suffix = hover ? 'Hover' : '';
		const num = function(name){ return Math.max(0, +cells[name + suffix] || 0); };
		const margin = num('margin'), border = num('borderSize'), showTitle = !!cells['title' + suffix], titleHeight = num('titleHeight');
		const titleOverlay = cells.titlePosition == TitlePosition.over;
		const height = Math.round((width - 2 * margin - 2 * border) * ratio) + 2 * border + (showTitle && !titleOverlay ? titleHeight : 0);
		tile.parentNode.style.width = width + 'px';
		tile.parentNode.style.height = (Math.min(height, maxHeight) + 2 * margin) + 'px';
		tile.classList.toggle('is-overlay', titleOverlay);
		const style = tile.style;
		style.margin = margin + 'px';
		style.opacity = Math.min(1, num('opacity'));
		style.border = border + 'px solid ' + cells['borderColor' + suffix];
		style.borderRadius = num('borderRadius') + 'px';
		style.backgroundColor = rgba(cells['backgroundColor' + suffix], num('backgroundOpacity'));
		style.boxShadow = shadow(cells['shadow' + suffix]);
		style.backdropFilter = num('blur') ? 'blur(' + num('blur') + 'px)' : 'none';
		const moves = hover && !window.matchMedia('(prefers-reduced-motion: reduce)').matches; // as on the dial: no lift or zoom then
		style.transform = (moves && hoverTransform(cells.hoverEffect)) || 'none';
		const title = tile.lastElementChild.style;
		title.display = showTitle ? '' : 'none';
		title.height = titleHeight + 'px';
		title.lineHeight = titleHeight + 'px';
		title.fontSize = num('titleFontSize') + 'pt';
		title.fontFamily = cells.titleFont;
		title.fontWeight = cells.titleBold ? '600' : 'normal';
		title.color = cells['titleColor' + suffix];
		title.backgroundColor = rgba(cells['titleBackgroundColor' + suffix], num('titleBackgroundOpacity'));
		title.borderTop = num('titleBorderSize') + 'px solid ' + cells['borderColor' + suffix];
	}

	return { clickEffectRules: clickEffectRules, playClickEffect: playClickEffect, paintTile: paintTile };
})();
