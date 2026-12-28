/* exported dial */
// The dial's grid: draws a page of tiles from what js/dial.js holds (app.settings, app.node, app.path and the
// pictures already in memory, app.getCachedImage). It sends no messages and handles no input: what it can't
// draw by itself (pictures still to load or make) it hands back to js/dial.js.
// A window property, like `app`: the tests, the benchmark probe and the screenshot maker reach it.
// eslint-disable-next-line no-var
var dial = {
	page: 1, // shown page of the folder, 1-based
	maxPage: 1,
	size: { rows: 0, columns: 0 }, // of the grid drawn (QDCommon.gridSize): the folder's own, or the settings'
	LOADING_ICON: 'url(/img/loading.svg)' // Spinner on a tile while its picture is made
};

dial.init = function(){
	dial.titleElement = document.createElement('title');
	document.head.appendChild(dial.titleElement);
};

// ----- Styles: one stylesheet built from the settings, replaced as a whole when they change -----
dial.TILE = '.qd-grid td>a'; // A tile: its first <div> is the picture, its last the title
// A tile under the pointer, or reached with Tab: both get the hover look (a keyboard user sees which tile Enter opens)
dial.TILE_ACTIVE = dial.TILE + ':is(:hover, :focus-visible)';
dial.FOCUS_OUTLINE_FALLBACK = 'Highlight'; // the system's selection colour, for a theme without an accent colour
// What a smooth hover fades on a tile and on its picture and title
dial.TILE_FADES = ['margin', 'width', 'height', 'border-color', 'border-width', 'border-radius', 'opacity', 'box-shadow', 'transform', 'backdrop-filter'];
dial.TITLE_FADES = ['color', 'background-color', 'height', 'line-height', 'font-size', 'border-color'];
// ...and with reduced motion (e.g. Windows' "Show animations" off): colours, borders, opacity and shadows still fade,
// but nothing moves or grows: no lift or zoom, and sizes change at once
dial.STILL_TILE_FADES = ['border-color', 'opacity', 'box-shadow', 'backdrop-filter'];
dial.STILL_TITLE_FADES = ['color', 'background-color', 'border-color'];

dial.initStyles = function(){
	const oldStyle = dial.styleElement, c = app.settings.grid.cells;
	dial.styleElement = document.createElement('style');
	document.head.appendChild(dial.styleElement);
	const sheet = dial.styleElement.sheet;
	const insert = text => sheet.cssRules[sheet.insertRule(text, sheet.cssRules.length)].style;
	// Adds a rule from its declarations ('property: value'; one that is false or empty is left out).
	// Returns the rule's style, for the values set later.
	const add = (selector, declarations = []) => insert(selector + ' { ' + declarations.filter(Boolean).map(declaration => declaration + ';').join(' ') + ' }');
	dial._addPageRules(add);
	dial.layoutRules = dial._addTileRules(add, insert);
	dial._addLineRules(add);
	dial._addTitleRules(add);
	dial._addPictureRules(add);
	QDTileLook.clickEffectRules(dial.TILE, c.clickEffect, c.titleColorHover).forEach(insert);
	dial.applyAccent();
	if(oldStyle) document.head.removeChild(oldStyle);
};
dial._addPageRules = function(add){ // The page and its background
	const s = app.settings;
	add('html', ['height: 100%']);
	const body = add('body', ['user-select: none', 'display: flex', 'width: 100%', 'height: 100%', 'margin: 0', 'padding: 0',
		'background-color: ' + s.backgroundColor, 'background-image: ' + QDThemes.background(s.backgroundImage, s.backgroundGradient)]);
	QDCommon.applyImageMode(s.backgroundMode, body);
};
// The grid, its cells, and the tiles with their pictures' panels, as they are and under the pointer.
// Returns the rules updateGridLayout sizes for the window.
dial._addTileRules = function(add, insert){
	const c = app.settings.grid.cells, Themes = QDThemes, TILE = dial.TILE, ACTIVE = dial.TILE_ACTIVE;
	const smooth = (+c.hoverEffect || Themes.HoverEffect.instant) != Themes.HoverEffect.instant;
	const hoverTransform = Themes.hoverTransform(c.hoverEffect);
	const blur = radius => 'backdrop-filter: ' + (radius > 0 ? 'blur(' + radius + 'px)' : 'none');
	const fading = properties => 'transition: ' + properties.map(property => property + ' .2s').join(', ');
	add('.qd-grid', ['border-collapse: collapse', 'margin: auto']);
	const cell = add('.qd-grid td', ['margin: 0', 'padding: 0']);
	const cellHover = add('.qd-grid td:hover');
	const tile = add(TILE, ['display: block', 'position: relative', 'z-index: 0', 'outline: none', 'overflow: hidden', 'text-decoration: none',
		'margin: ' + c.margin + 'px', 'opacity: ' + c.opacity, 'border: ' + c.borderSize + 'px solid ' + c.borderColor,
		'border-radius: ' + c.borderRadius + 'px', 'box-shadow: ' + Themes.shadow(c.shadow), blur(c.blur), smooth && fading(dial.TILE_FADES)]);
	const tileHover = add(ACTIVE, ['z-index: 1', 'border-color: ' + c.borderColorHover, 'border-width: ' + c.borderSizeHover + 'px',
		'margin: ' + c.marginHover + 'px', 'opacity: ' + c.opacityHover, 'border-radius: ' + c.borderRadiusHover + 'px',
		'box-shadow: ' + Themes.shadow(c.shadowHover), blur(c.blurHover), hoverTransform && 'transform: ' + hoverTransform]);
	// The hover look alone may not differ from the normal one: a ring in the theme's accent marks the tile Tab reached
	const accent = QDCommon.HEX_COLOR.test(app.settings.accentColor || '') ? app.settings.accentColor : dial.FOCUS_OUTLINE_FALLBACK;
	add(TILE + ':focus-visible', ['outline: 2px solid ' + accent, 'outline-offset: 2px']);
	if(smooth) add(TILE + '>div', [fading(dial.TITLE_FADES)]);
	insert('@media (prefers-reduced-motion: reduce) { '
		+ TILE + ' { transition-property: ' + dial.STILL_TILE_FADES.join(', ') + ' !important; } '
		+ TILE + '>div { transition-property: ' + dial.STILL_TITLE_FADES.join(', ') + ' !important; } '
		+ ACTIVE + ' { transform: none !important; } }');
	const panel = add(TILE + '>div:first-child', ['background-repeat: no-repeat']);
	if(c.backgroundColor) panel.backgroundColor = Themes.rgba(c.backgroundColor, c.backgroundOpacity);
	const panelHover = add(ACTIVE + '>div:first-child');
	panelHover.backgroundColor = Themes.rgba(c.backgroundColorHover, c.backgroundOpacityHover);
	return { cell, cellHover, tile, tileHover, panel, panelHover };
};
// The lines between the cells (grid.lines). Each cell draws the lines of its end and bottom edges on a ::before layer,
// centred on the edge: they take no room, so the cells keep their sizes, and the tiles cover them (the next cell's tile
// comes later in the page). The layer reaches half a line into the next cells and starts half a line into its own, after
// the lines of the cells before it, so no two lines overlap (see-through lines would be darker where they cross).
// With the frame, the outer cells draw it inside their outer edges. With "While dragging" the lines are transparent
// until a tile is dragged (body.is-dragging, see showDragging).
dial._addLineRules = function(add){
	const lines = app.settings.grid.lines, Themes = QDThemes;
	if(!lines || +lines.show == Themes.GridLines.never) return;
	const CELL = '.qd-grid td', border = Themes.lineBorder(lines), half = lines.width / 2 + 'px';
	const frame = side => lines.frame ? 'border-' + side + ': ' + border : '';
	add(CELL, ['position: relative']);
	add(CELL + '::before', ['content: ""', 'position: absolute', 'pointer-events: none', 'inset-block: ' + half + ' -' + half, 'inset-inline: ' + half + ' -' + half,
		'border-inline-end: ' + border, 'border-block-end: ' + border]);
	add(CELL + ':first-child::before', ['inset-inline-start: 0', frame('inline-start')]);
	add('.qd-grid tr:first-child td::before', ['inset-block-start: 0', frame('block-start')]);
	add(CELL + ':last-child::before', ['inset-inline-end: 0', lines.frame ? '' : 'border-inline-end: none']);
	add('.qd-grid tr:last-child td::before', ['inset-block-end: 0', lines.frame ? '' : 'border-block-end: none']);
	if(+lines.show == Themes.GridLines.whileDragging){
		add('body:not(.is-dragging) ' + CELL + '::before', ['border-color: transparent']);
	}
};
// A tile is being dragged on the dial (js/dial.js): grid lines set to show while dragging show
dial.showDragging = function(isDragging){
	document.body.classList.toggle('is-dragging', isDragging);
};
dial._addTitleRules = function(add){ // The titles, as they are and under the pointer
	const c = app.settings.grid.cells, Themes = QDThemes, TILE = dial.TILE;
	const shown = isShown => 'display: ' + (isShown ? 'block' : 'none');
	const overPicture = c.titlePosition == Themes.TitlePosition.over ? ['position: absolute', 'left: 0', 'right: 0', 'bottom: 0'] : [];
	add(TILE + '>div:last-child', [shown(c.title), 'height: ' + c.titleHeight + 'px', 'line-height: ' + c.titleHeight + 'px', 'padding: 0 4px',
		'font-size: ' + c.titleFontSize + 'pt', 'font-family: ' + c.titleFont, 'font-weight: ' + (c.titleBold ? '600' : 'normal'),
		'text-align: center', 'overflow: hidden', 'white-space: nowrap', 'text-overflow: ellipsis', 'color: ' + c.titleColor,
		'border-top: ' + c.titleBorderSize + 'px solid ' + c.borderColor,
		'background-color: ' + Themes.rgba(c.titleBackgroundColor, c.titleBackgroundOpacity), ...overPicture]);
	add(dial.TILE_ACTIVE + '>div:last-child', [shown(c.titleHover), 'height: ' + c.titleHeightHover + 'px', 'line-height: ' + c.titleHeightHover + 'px',
		'font-size: ' + c.titleFontSizeHover + 'pt', 'color: ' + c.titleColorHover, 'border-top-width: ' + c.titleBorderSizeHover + 'px',
		'border-top-color: ' + c.borderColorHover, 'background-color: ' + Themes.rgba(c.titleBackgroundColorHover, c.titleBackgroundOpacityHover)]);
};
// What each kind of cell shows. A picture mode (QDCommon.applyImageMode) changes a rule's own values, unless it is ImageMode.inherit.
dial._addPictureRules = function(add){
	const g = app.settings.grid, TILE = dial.TILE, applyImageMode = QDCommon.applyImageMode;
	add(TILE + '.is-empty', ['display: none']);
	applyImageMode(g.backIconMode, add(TILE + '.is-back :first-child', ['background-image: ' + g.backIcon]));
	// Folder and bookmark pictures are stretched unless a mode says otherwise (no-repeat comes from the panel's rule)
	applyImageMode(g.folderIconMode, add(TILE + '.is-folder :first-child', ['background-image: ' + g.folderIcon, 'background-size: 100% 100%']));
	add(TILE + '.is-bookmark :first-child', ['background-size: 100% 100%']);
	add(TILE + '.is-loading :first-child', ['background-image: ' + dial.LOADING_ICON, 'background-size: auto', 'background-position: center']);
};
// The theme's accent colour for the dialogs and popups, once js/ui.js is loaded (js/dial.js loads it when first needed)
dial.applyAccent = function(){
	if(window.QDUI && app.settings) QDUI.setAccent(app.settings.accentColor);
};

// ----- The grid: a table of rows x columns cells, each holding one tile (an <a> with a picture and a title) -----
dial.initGrid = function(){
	const oldGrid = dial.grid;
	const { rows, columns } = dial.size = QDCommon.gridSize(app.settings.grid, app.node);
	dial.grid = document.createElement('table');
	dial.grid.className = 'qd-grid';
	dial.grid.getLink = index => dial.grid.rows[Math.floor(index / columns)].cells[index % columns].firstChild;
	for(let i = 0; i < rows; i++){
		const row = dial.grid.insertRow();
		for(let j = 0; j < columns; j++){
			const cell = row.insertCell();
			cell.dataset.index = i * columns + j;
			const link = document.createElement('a');
			link.className = 'is-empty';
			link.appendChild(document.createElement('div')); // picture
			link.appendChild(document.createElement('div')); // title
			link.draggable = true;
			cell.appendChild(link);
		}
	}
	document.body.appendChild(dial.grid);
	dial.updateGridLayout();
	if(oldGrid) oldGrid.remove();
};
// The grid follows the folder shown (app.node), which may have rows and columns of its own: built again when they differ
dial.fitGridToFolder = function(){
	const { rows, columns } = QDCommon.gridSize(app.settings.grid, app.node);
	if(rows != dial.size.rows || columns != dial.size.columns) dial.initGrid();
};
dial.cellIndex = function(target){ // cell number on this page of the cell an element is in; -1 outside the grid
	const cell = dial.grid && target && target.closest ? target.closest('td') : null;
	return cell && dial.grid.contains(cell) ? +cell.dataset.index : -1;
};
dial.cellCount = () => dial.size.rows * dial.size.columns; // the cells of a page, Back's included
// Back takes the first cell of a folder's pages: not in a grid of one cell, which would leave no cell for the tiles
dial.isBackShown = () => !!app.settings.grid.backNode && app.path != '/' && dial.cellCount() > 1;
dial.isBackCell = cellIndex => cellIndex == 0 && dial.isBackShown();
dial.nodeIndex = function(cellIndex){ // position in the folder of the tile shown at cellIndex
	return (dial.page - 1) * dial.cellCount() + cellIndex - (dial.isBackShown() ? dial.page : 0);
};
dial.updateGridLayout = function(){ // Cell and tile sizes for this window (normal and hover)
	const g = app.settings.grid, c = g.cells, rules = dial.layoutRules, parent = dial.grid.parentElement;
	const titleBelow = c.titlePosition != QDThemes.TitlePosition.over; // a title over the picture takes no room of its own
	const ratio = QDCommon.tileRatio(g); // height : width of a cell
	// The largest cells of that shape the window has room for, by its width or by its height
	let cellWidth = (parent.offsetWidth - 2 * g.margin) / dial.size.columns;
	let cellHeight = (parent.offsetHeight - 2 * g.margin) / dial.size.rows;
	if(cellWidth * ratio <= cellHeight) cellHeight = cellWidth * ratio;
	else cellWidth = cellHeight / ratio;
	const px = v => v + 'px';
	const layout = (suffix, cell, tile, panel) => { // suffix: '' or 'Hover'
		const margin = c['margin' + suffix], border = c['borderSize' + suffix], titleBorder = titleBelow ? c['titleBorderSize' + suffix] : 0;
		const linkWidth = cellWidth - 2 * (margin + 1) - 2 * border;
		const linkHeight = cellHeight - 2 * (margin + 1) - 2 * border - titleBorder;
		cell.width = px(cellWidth);
		cell.height = px(cellHeight);
		tile.width = px(linkWidth);
		tile.height = px(linkHeight);
		panel.height = px(titleBelow && c['title' + suffix] ? linkHeight - c['titleHeight' + suffix] - 1 - c['titleBorderSize' + suffix] : linkHeight);
	};
	layout('', rules.cell, rules.tile, rules.panel);
	layout('Hover', rules.cellHover, rules.tileHover, rules.panelHover);
};

// ----- Tiles: what each cell of the current page shows -----
// Fills the cells of the current page from app.node. Returns what it could not finish:
//   pending: [{ link, node }] whose pictures are stored apart and not in memory yet (js/dial.js loads them, then showImages)
//   missing: links of bookmarks with no picture at all, shown loading (js/dial.js has their pictures made)
dial.populateGrid = function(){
	const NodeType = QDCommon.NodeType, unfinished = { pending: [], missing: [] };
	const cellCount = dial.cellCount(), backShown = dial.isBackShown(), cellsPerPage = cellCount - (backShown ? 1 : 0);
	let linkIndex = 0;
	if(backShown) dial._showBack(dial.grid.getLink(linkIndex++));
	const children = app.node.children;
	dial.maxPage = Math.max(1, Math.ceil(children.length / cellsPerPage)); // an empty folder still has its first page
	if(dial.page > dial.maxPage) dial.page = dial.maxPage;
	const first = (dial.page - 1) * cellsPerPage;
	for(const node of children.slice(first, first + cellsPerPage)){
		const link = dial.grid.getLink(linkIndex++);
		if(node.type == NodeType.folder) dial._showFolder(link, node, unfinished);
		else if(node.type == NodeType.bookmark) dial._showBookmark(link, node, unfinished);
		else dial._showEmpty(link);
	}
	while(linkIndex < cellCount) dial._showEmpty(dial.grid.getLink(linkIndex++));
	return unfinished;
};
dial._showEmpty = function(link){
	dial._resetTile(link, null, 'is-empty');
	link.removeAttribute('href');
};
// Back: a link to the folder above (a middle click or Ctrl+click opens it in a new tab). A plain click goes back in
// the tab's history when the tab came from that folder, so it isn't there twice; otherwise (the folder was opened in
// a new tab, or from a link) the folder above takes this page's place.
dial._showBack = function(link){
	dial._resetTile(link, null, 'is-back');
	link.lastChild.innerText = QDCommon.text('tileBackTitle');
	const parentPath = app.path.slice(0, app.path.lastIndexOf('/', app.path.length - 2) + 1); // '/Work/Sub/' -> '/Work/'
	link.href = dial.folderAddress(parentPath);
	link.onclick = e => {
		if(e.ctrlKey || e.shiftKey || e.metaKey || e.altKey) return;
		e.preventDefault();
		if(dial._cameFrom(parentPath)) window.history.back();
		else window.location.replace(link.href);
	};
};
// The dial's address for a folder ('/' or '/Work/'); ?bg= lets dialbg.js paint the page's colour before the settings come
dial.folderAddress = function(path){
	const folder = path == '/' ? '' : '&path=' + encodeURIComponent(path.slice(0, -1));
	return '?bg=' + encodeURIComponent(app.settings.backgroundColor) + folder;
};
// Whether the page before this one in the tab is the dial on the folder at path
dial._cameFrom = function(path){
	if(window.history.length < 2 || !document.referrer) return false;
	try {
		const from = new URL(document.referrer);
		return from.origin == window.location.origin && from.pathname == window.location.pathname && app.pathOf(from) == path;
	} catch(e) {
		return false;
	}
};
dial._showFolder = function(link, node, unfinished){
	dial._resetTile(link, node, 'is-folder');
	if(node.__isLoading) dial.showLoading(link);
	else dial._showPicture(link, node, unfinished);
	link.lastChild.innerText = node.title;
	dial._openIn(link, app.settings.grid.openFolderMethod);
	link.href = dial.folderAddress(app.path + node.title + '/');
};
dial._showBookmark = function(link, node, unfinished){
	dial._resetTile(link, node, 'is-bookmark');
	if(node.__isLoading){ // Its picture is being made (Refresh, Capture page, Apply to tiles): the spinner stays through a redraw
		dial.showLoading(link);
	} else if(!dial._showPicture(link, node, unfinished)){
		dial.showLoading(link);
		unfinished.missing.push(link);
	}
	link.lastChild.innerText = node.title;
	dial._openIn(link, app.settings.grid.openBookmarkMethod);
	link.href = node.url;
};
// A cell before it shows `node` (none: an empty cell or Back): no click handler, opening in this tab, the node's
// picture mode, and no picture left from the tile it showed before
dial._resetTile = function(link, node, className){
	link.gridNode = node;
	link.className = className;
	link.onclick = null;
	dial._openIn(link, QDCommon.OpenIn.thisTab);
	QDCommon.applyImageMode((node && node.imageMode) ?? QDCommon.ImageMode.inherit, link.firstChild.style);
	if(!node){
		dial._setPicture(link, null, null);
		link.firstChild.style.backgroundImage = '';
	}
};
dial._openIn = function(link, method){ // method: QDCommon.OpenIn
	if(method == QDCommon.OpenIn.newTab) link.target = '_blank';
	else link.removeAttribute('target');
};
// What a tile shows: the node whose stored picture it is (id; null for none, or one kept in the node itself) and
// the picture (src), so the same picture is not set again
dial._setPicture = function(link, id, src){
	link._imageId = id;
	link._imageSrc = src;
};
// A node's picture on its tile. A picture stored apart that is not in memory yet goes on unfinished.pending.
// Returns false when the node has no picture yet (and none was tried: '0' means none could be made).
dial._showPicture = function(link, node, unfinished){
	const style = link.firstChild.style;
	if(!node.image || node.image == QDCommon.PictureMark.none){
		dial._setPicture(link, null, null);
		style.backgroundImage = '';
		return node.image == QDCommon.PictureMark.none;
	}
	if(!QDCommon.hasPicture(node)){ // Kept in the node itself
		dial._setPicture(link, null, null);
		style.backgroundImage = QDCommon.toCssUrl(node.image);
		return true;
	}
	const cached = app.getCachedImage(node.id); // Stored apart, loaded on demand
	if(cached){ // Already in memory: show it in this same frame (no message, no copy)
		if(link._imageSrc != cached) style.backgroundImage = 'url("' + cached + '")';
		dial._setPicture(link, node.id, cached);
	} else {
		if(link._imageId != node.id) style.backgroundImage = '';
		unfinished.pending.push({ link, node });
	}
	return true;
};
// The pictures populateGrid left pending: images is { node id: data URL }. A tile that shows another node by now is left alone.
dial.showImages = function(pending, images){
	for(const entry of pending){
		if(entry.link.gridNode != entry.node || !images[entry.node.id]) continue;
		entry.link._imageId = entry.node.id;
		entry.link._imageSrc = images[entry.node.id];
		entry.link.firstChild.style.backgroundImage = 'url("' + images[entry.node.id] + '")';
	}
};
// The click effect of the settings on a tile (Back, a folder or a bookmark); pointerX, pointerY: the pointer, or none for the middle
dial.showClick = function(link, pointerX, pointerY){
	if(+app.settings.grid.cells.clickEffect && !link.classList.contains('is-empty')) QDTileLook.playClickEffect(link, pointerX, pointerY);
};
// A spinner until the background page sends the new picture. The tile keeps its own class (is-bookmark, is-folder):
// is-loading comes after their rules, so its picture wins. The next redraw sets the class again (_resetTile).
dial.showLoading = function(link){
	link.classList.add('is-loading');
	dial._setPicture(link, null, null); // Show the result even if the picture comes back unchanged
	link.firstChild.style.backgroundImage = dial.LOADING_ICON;
};
