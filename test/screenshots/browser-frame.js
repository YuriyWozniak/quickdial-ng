// The browser window drawn around the pages in the screenshots (see README.md in this folder): a tab
// strip and a toolbar like Firefox's on Windows, without its logo, in the browser's light or dark colours
// (prefers-color-scheme follows the colour scheme of the Playwright context).
//
// Exports
//   FRAME_HEIGHT  height of the tab strip and toolbar, in CSS pixels; the page frame starts below it
//   frameHtml()   html put at the top of the test host page (test/index.html), with a function
//                 setBrowser({ tabs: [{ title, icon, active }], url, identity }) the script calls for each picture:
//                 icon is 'qd' (Quick Dial NG's icon) or a colour; url empty shows the search placeholder;
//                 identity names the extension in front of a moz-extension address
'use strict';

const TAB_STRIP_HEIGHT = 44, TOOLBAR_HEIGHT = 41; // as measured in Firefox 162 (the "Nova" design); the toolbar's height includes its bottom line
const FRAME_HEIGHT = TAB_STRIP_HEIGHT + TOOLBAR_HEIGHT;

// Colours and sizes measured in Firefox 162: tabs and the address field are pills, the toolbar has no line above it,
// the address field fills the toolbar, as it does once Firefox's two flexible spaces are removed in Customize Toolbar
const STYLE = `
#qd-browser{--strip:#f6f5f4;--bar:#f7f7f6;--tab:#f9f9f8;--field:#eaeae9;--chip:#cbcccc;--text:#15141a;--muted:#5b5b66;--faint:#a9a9b0;--line:#e2e2e3;--tab-shadow:0 1px 4px rgba(0,0,0,.28),0 0 0 .5px rgba(0,0,0,.1);
	font:12px "Segoe UI",Inter,system-ui,sans-serif;color:var(--text);user-select:none}
@media (prefers-color-scheme: dark){#qd-browser{--strip:#353535;--bar:#535353;--tab:#535353;--field:#3a3a3a;--chip:#575757;--text:#f2f2f0;--muted:#cfcfcd;--faint:#8e8e8c;--line:#5c5c5c;--tab-shadow:0 1px 4px rgba(0,0,0,.4)}}
#qd-browser .strip{height:${TAB_STRIP_HEIGHT}px;background:var(--strip);display:flex;align-items:center;padding:0 0 0 4px;gap:3px}
#qd-browser .tab{height:32px;width:221px;display:flex;align-items:center;gap:8px;padding:0 9px 0 11px;border-radius:16px}
#qd-browser .tab.on{background:var(--tab);box-shadow:var(--tab-shadow)}
#qd-browser .tab span{flex:1;white-space:nowrap;overflow:hidden;font-size:13px}
#qd-browser .tab i,#qd-browser .tab img{width:16px;height:16px;border-radius:4px;flex:none}
#qd-browser .x{width:14px;height:14px}
#qd-browser .plus{width:36px;height:32px;display:grid;place-items:center}
#qd-browser .win{margin-left:auto;display:flex;height:100%;align-items:center}#qd-browser .win div{width:46px;height:100%;display:grid;place-items:center}#qd-browser .win .all{width:40px}
#qd-browser .bar{height:${TOOLBAR_HEIGHT}px;background:var(--bar);display:flex;align-items:center;padding:0 2px;border-bottom:1px solid var(--line);box-sizing:border-box}
#qd-browser .btn{width:36px;height:32px;display:grid;place-items:center;border-radius:16px;flex:none}#qd-browser .off{color:var(--faint)}
#qd-browser .url{flex:1;margin:0 6px;height:32px;border-radius:16px;background:var(--field);display:flex;align-items:center;gap:7px;padding:0 12px 0 4px;font-size:14px;white-space:nowrap;overflow:hidden}
#qd-browser .chip{height:24px;border-radius:12px;background:var(--chip);display:flex;align-items:center;gap:3px;padding:0 6px 0 8px;flex:none}
#qd-browser .url .hint{color:var(--muted)}#qd-browser .url .id{background:var(--bar);border-radius:10px;padding:2px 9px;font-size:12px}
#qd-browser svg{stroke:currentColor;fill:none;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}#qd-browser svg .full{fill:currentColor;stroke:none}`;

// Toolbar and window drawings, 16×16
const DRAWINGS = {
	back: '<path d="M13 8H3.5M7.5 4 3.5 8l4 4"/>', forward: '<path d="M3 8h9.5M8.5 4l4 4-4 4"/>',
	reload: '<path d="M13 8a5 5 0 1 1-1.5-3.6M13 2.5v3h-3"/>', search: '<circle cx="7" cy="7" r="4.5"/><path d="m10.5 10.5 3 3"/>',
	chevron: '<path d="m4.5 6.5 3.5 3.5 3.5-3.5"/>',
	sidebar: '<rect x="1.75" y="3.25" width="12.5" height="9.5" rx="2.5"/><path class="full" d="M4.25 3.25H7v9.5H4.25a2.5 2.5 0 0 1-2.5-2.5v-4.5a2.5 2.5 0 0 1 2.5-2.5z"/>',
	account: '<circle cx="8" cy="8" r="6.25"/><circle class="full" cx="8" cy="6.4" r="2"/><path class="full" d="M4.3 11.9a4.1 4.1 0 0 1 7.4 0A5.6 5.6 0 0 1 8 13.4a5.6 5.6 0 0 1-3.7-1.5z"/>',
	puzzle: '<path d="M3 6h2.5a1.5 1.5 0 0 1 3 0H11v2.5a1.5 1.5 0 0 1 0 3V14H3v-2.5a1.5 1.5 0 0 0 0-3z"/>', menu: '<path d="M3 4.5h10M3 8h10M3 11.5h10"/>',
	allTabs: '<path d="M8 12.25H4a2.25 2.25 0 0 1-2.25-2.25V5.5A2.25 2.25 0 0 1 4 3.25h7.5a2.25 2.25 0 0 1 2.25 2.25v1.25"/><path class="full" d="M4 3.25h3.5v2.5H1.75V5.5A2.25 2.25 0 0 1 4 3.25z"/><circle cx="11.25" cy="10.75" r="2.1"/><path d="m12.9 12.4 1.6 1.6"/>',
	plus: '<path d="M8 3v10M3 8h10"/>',
	minimize: '<path d="M3 8h10"/>', maximize: '<rect x="3.5" y="3.5" width="9" height="9"/>', close: '<path d="m3.5 3.5 9 9M12.5 3.5l-9 9"/>',
	tabClose: '<path d="m4.5 4.5 7 7M11.5 4.5l-7 7"/>'
};
const draw = (name, size = 16) => `<svg width="${size}" height="${size}" viewBox="0 0 16 16">${DRAWINGS[name]}</svg>`;

function frameHtml() {
	return `<style>${STYLE}</style><div id="qd-browser"><div class="strip" id="qd-tabs"></div>
		<div class="bar"><div class="btn">${draw('sidebar')}</div><div class="btn">${draw('back')}</div><div class="btn off">${draw('forward')}</div><div class="btn">${draw('reload')}</div>
		<div class="url" id="qd-url"></div>
		<div class="btn"><img src="img/icon.svg" width="18" height="18" alt=""></div><div class="btn">${draw('account')}</div><div class="btn">${draw('puzzle')}</div><div class="btn">${draw('menu')}</div></div></div>
		<script>
		function setBrowser({ tabs, url, identity }) {
			const icon = t => t.icon === 'qd' ? '<img src="img/icon.svg" alt="">' : '<i style="background:' + t.icon + '"></i>';
			document.getElementById('qd-tabs').innerHTML = tabs.map(t => '<div class="tab' + (t.active ? ' on' : '') + '">' + icon(t) + '<span>' + t.title + '</span>'
				+ '<svg class="x" viewBox="0 0 16 16">${DRAWINGS.tabClose}</svg></div>').join('')
				+ '<div class="plus">${draw('plus')}</div><div class="win"><div class="all">${draw('allTabs')}</div><div>${draw('minimize', 12)}</div><div>${draw('maximize', 12)}</div><div>${draw('close', 12)}</div></div>';
			document.getElementById('qd-url').innerHTML = '<div class="chip">${draw('search')}${draw('chevron', 12)}</div>' + (url
				? (identity ? '<span class="id">' + identity + '</span>' : '') + '<span>' + url + '</span>'
				: '<span class="hint">Search or enter address</span>');
		}
		</script>`;
}

module.exports = { FRAME_HEIGHT, frameHtml };
