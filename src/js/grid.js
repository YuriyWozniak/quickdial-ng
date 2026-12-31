/* exported dialGrid */
// The dial's grid: draws a page of tiles from what js/dial.js holds (dialPage.settings, dialPage.folder, dialPage.path and the
// pictures already in memory, dialPage.getCachedImage). It sends no messages and handles no input: what it can't
// draw by itself (pictures still to load or make) it hands back to js/dial.js.
// A window property, like `dialPage`: the tests, the benchmark probe and the screenshot maker reach it.
// eslint-disable-next-line no-var
var dialGrid = {
	page: 1, // shown page of the folder, 1-based
	maxPage: 1,
	size: { rows: 0, columns: 0 }, // of the grid drawn (QDCommon.gridSize): the folder's own, or the settings'
	LOADING_ICON: 'url(/img/loading.svg)' // Spinner on a tile while its picture is made
};

dialGrid.init = function(){
	dialGrid.titleElement = document.createElement('title');
	document.head.appendChild(dialGrid.titleElement);
};

// ----- Styles: one stylesheet built from the settings, replaced as a whole when they change -----
dialGrid.TILE = '.qd-grid td>a'; // A tile: its first <div> is the picture, its last the title
// A tile under the pointer, or reached with Tab: both get the hover look (a keyboard user sees which tile Enter opens)
dialGrid.TILE_ACTIVE = dialGrid.TILE + ':is(:hover, :focus-visible)';
dialGrid.FOCUS_OUTLINE_FALLBACK = 'Highlight'; // the system's selection colour, for a theme without an accent colour
// What a smooth hover fades on a tile and on its picture and title
dialGrid.TILE_FADES = ['margin', 'width', 'height', 'border-color', 'border-width', 'border-radius', 'opacity', 'box-shadow', 'transform', 'backdrop-filter'];
dialGrid.TITLE_FADES = ['color', 'background-color', 'height', 'line-height', 'font-size', 'border-color'];
// ...and with reduced motion (e.g. Windows' "Show animations" off): colours, borders, opacity and shadows still fade,
// but nothing moves or grows: no lift or zoom, and sizes change at once
dialGrid.STILL_TILE_FADES = ['border-color', 'opacity', 'box-shadow', 'backdrop-filter'];
dialGrid.STILL_TITLE_FADES = ['color', 'background-color', 'border-color'];

dialGrid.initStyles = function(){
	const oldStyle = dialGrid.styleElement, c = dialPage.settings.grid.cells;
	dialGrid.styleElement = document.createElement('style');
	document.head.appendChild(dialGrid.styleElement);
	const sheet = dialGrid.styleElement.sheet;
	const insert = text => sheet.cssRules[sheet.insertRule(text, sheet.cssRules.length)].style;
	// Adds a rule from its declarations ('property: value'; one that is false or empty is left out).
	// Returns the rule's style, for the values set later.
	const add = (selector, declarations = []) => insert(selector + ' { ' + declarations.filter(Boolean).map(declaration => declaration + ';').join(' ') + ' }');
	dialGrid._addPageRules(add);
	dialGrid.layoutRules = dialGrid._addTileRules(add, insert);
	dialGrid._addLineRules(add);
	dialGrid._addTitleRules(add);
	dialGrid._addPictureRules(add);
	QDTileLook.clickEffectRules(dialGrid.TILE, c.clickEffect, c.titleColorHover).forEach(insert);
	dialGrid.applyAccent();
	if(oldStyle) document.head.removeChild(oldStyle);
};
dialGrid._addPageRules = function(add){ // The page and its background
	const s = dialPage.settings;
	add('html', ['height: 100%']);
	const body = add('body', ['user-select: none', 'display: flex', 'width: 100%', 'height: 100%', 'margin: 0', 'padding: 0',
		'background-color: ' + s.backgroundColor, 'background-image: ' + QDThemes.background(s.backgroundImage, s.backgroundGradient)]);
	QDCommon.applyImageMode(s.backgroundMode, body);
};
// The grid, its cells, and the tiles with their pictures' panels, as they are and under the pointer.
// Returns the rules updateGridLayout sizes for the window.
dialGrid._addTileRules = function(add, insert){
	const c = dialPage.settings.grid.cells, Themes = QDThemes, TILE = dialGrid.TILE, ACTIVE = dialGrid.TILE_ACTIVE;
	const smooth = (+c.hoverEffect || Themes.HoverEffect.instant) != Themes.HoverEffect.instant;
	const hoverTransform = Themes.hoverTransform(c.hoverEffect);
	const blur = radius => 'backdrop-filter: ' + (radius > 0 ? 'blur(' + radius + 'px)' : 'none');
	const fading = properties => 'transition: ' + properties.map(property => property + ' .2s').join(', ');
	add('.qd-grid', ['border-collapse: collapse', 'margin: auto']);
	const cell = add('.qd-grid td', ['margin: 0', 'padding: 0']);
	const cellHover = add('.qd-grid td:hover');
	const tile = add(TILE, ['display: block', 'position: relative', 'z-index: 0', 'outline: none', 'overflow: hidden', 'text-decoration: none',
		'margin: ' + c.margin + 'px', 'opacity: ' + c.opacity, 'border: ' + c.borderSize + 'px solid ' + c.borderColor,
		'border-radius: ' + c.borderRadius + 'px', 'box-shadow: ' + Themes.shadow(c.shadow), blur(c.blur), smooth && fading(dialGrid.TILE_FADES)]);
	const tileHover = add(ACTIVE, ['z-index: 1', 'border-color: ' + c.borderColorHover, 'border-width: ' + c.borderSizeHover + 'px',
		'margin: ' + c.marginHover + 'px', 'opacity: ' + c.opacityHover, 'border-radius: ' + c.borderRadiusHover + 'px',
		'box-shadow: ' + Themes.shadow(c.shadowHover), blur(c.blurHover), hoverTransform && 'transform: ' + hoverTransform]);
	// The hover look alone may not differ from the normal one: a ring in the theme's accent marks the tile Tab reached
	const accent = QDCommon.HEX_COLOR.test(dialPage.settings.accentColor || '') ? dialPage.settings.accentColor : dialGrid.FOCUS_OUTLINE_FALLBACK;
	add(TILE + ':focus-visible', ['outline: 2px solid ' + accent, 'outline-offset: 2px']);
	if(smooth) add(TILE + '>div', [fading(dialGrid.TITLE_FADES)]);
	insert('@media (prefers-reduced-motion: reduce) { '
		+ TILE + ' { transition-property: ' + dialGrid.STILL_TILE_FADES.join(', ') + ' !important; } '
		+ TILE + '>div { transition-property: ' + dialGrid.STILL_TITLE_FADES.join(', ') + ' !important; } '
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
dialGrid._addLineRules = function(add){
	const lines = dialPage.settings.grid.lines, Themes = QDThemes;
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
dialGrid.showDragging = function(isDragging){
	document.body.classList.toggle('is-dragging', isDragging);
};
dialGrid._addTitleRules = function(add){ // The titles, as they are and under the pointer
	const c = dialPage.settings.grid.cells, Themes = QDThemes, TILE = dialGrid.TILE;
	const shown = isShown => 'display: ' + (isShown ? 'block' : 'none');
	const overPicture = c.titlePosition == Themes.TitlePosition.over ? ['position: absolute', 'left: 0', 'right: 0', 'bottom: 0'] : [];
	add(TILE + '>div:last-child', [shown(c.title), 'height: ' + c.titleHeight + 'px', 'line-height: ' + c.titleHeight + 'px', 'padding: 0 4px',
		'font-size: ' + c.titleFontSize + 'pt', 'font-family: ' + c.titleFont, 'font-weight: ' + (c.titleBold ? '600' : 'normal'),
		'text-align: center', 'overflow: hidden', 'white-space: nowrap', 'text-overflow: ellipsis', 'color: ' + c.titleColor,
		'border-top: ' + c.titleBorderSize + 'px solid ' + c.borderColor,
		'background-color: ' + Themes.rgba(c.titleBackgroundColor, c.titleBackgroundOpacity), ...overPicture]);
	add(dialGrid.TILE_ACTIVE + '>div:last-child', [shown(c.titleHover), 'height: ' + c.titleHeightHover + 'px', 'line-height: ' + c.titleHeightHover + 'px',
		'font-size: ' + c.titleFontSizeHover + 'pt', 'color: ' + c.titleColorHover, 'border-top-width: ' + c.titleBorderSizeHover + 'px',
		'border-top-color: ' + c.borderColorHover, 'background-color: ' + Themes.rgba(c.titleBackgroundColorHover, c.titleBackgroundOpacityHover)]);
};
// What each kind of cell shows. A picture mode (QDCommon.applyImageMode) changes a rule's own values, unless it is ImageMode.inherit.
dialGrid._addPictureRules = function(add){
	const g = dialPage.settings.grid, TILE = dialGrid.TILE, applyImageMode = QDCommon.applyImageMode;
	add(TILE + '.is-empty', ['display: none']);
	applyImageMode(g.backIconMode, add(TILE + '.is-back :first-child', ['background-image: ' + g.backIcon]));
	// The default folder picture and screenshots are stretched unless a mode says otherwise (no-repeat comes from the panel's rule)
	applyImageMode(g.folderIconMode, add(TILE + '.is-folder :first-child', ['background-image: ' + g.folderIcon, 'background-size: 100% 100%']));
	add(TILE + '.is-bookmark :first-child', ['background-size: 100% 100%']);
	add(TILE + '.is-loading :first-child', ['background-image: ' + dialGrid.LOADING_ICON, 'background-size: auto', 'background-position: center']);
};
// The theme's accent colour for the dialogs and popups, once js/ui.js is loaded (js/dial.js loads it when first needed)
dialGrid.applyAccent = function(){
	if(window.QDUI && dialPage.settings) QDUI.setAccent(dialPage.settings.accentColor);
};

// ----- The grid: a table of rows x columns cells, each holding one tile (an <a> with a picture and a title) -----
dialGrid.initGrid = function(){
	const oldGrid = dialGrid.grid;
	const { rows, columns } = dialGrid.size = QDCommon.gridSize(dialPage.settings.grid, dialPage.folder);
	dialGrid.grid = document.createElement('table');
	dialGrid.grid.className = 'qd-grid';
	dialGrid.grid.getLink = index => dialGrid.grid.rows[Math.floor(index / columns)].cells[index % columns].firstChild;
	for(let i = 0; i < rows; i++){
		const row = dialGrid.grid.insertRow();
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
	document.body.appendChild(dialGrid.grid);
	dialGrid.updateGridLayout();
	if(oldGrid) oldGrid.remove();
};
// The grid follows the folder shown (dialPage.folder), which may have rows and columns of its own: built again when they differ
dialGrid.fitGridToFolder = function(){
	const { rows, columns } = QDCommon.gridSize(dialPage.settings.grid, dialPage.folder);
	if(rows != dialGrid.size.rows || columns != dialGrid.size.columns) dialGrid.initGrid();
};
dialGrid.cellIndex = function(target){ // cell number on this page of the cell an element is in; -1 outside the grid
	const cell = dialGrid.grid && target && target.closest ? target.closest('td') : null;
	return cell && dialGrid.grid.contains(cell) ? +cell.dataset.index : -1;
};
dialGrid.cellCount = () => dialGrid.size.rows * dialGrid.size.columns; // the cells of a page, Back's included
// Back takes the first cell of a folder's pages: not in a grid of one cell, which would leave no cell for the tiles
dialGrid.isBackShown = () => !!dialPage.settings.grid.backNode && dialPage.path != '/' && dialGrid.cellCount() > 1;
dialGrid.isBackCell = cellIndex => cellIndex == 0 && dialGrid.isBackShown();
dialGrid.tileIndex = function(cellIndex){ // position in the folder of the tile shown at cellIndex
	return (dialGrid.page - 1) * dialGrid.cellCount() + cellIndex - (dialGrid.isBackShown() ? dialGrid.page : 0);
};
dialGrid.updateGridLayout = function(){ // Cell and tile sizes for this window (normal and hover)
	const g = dialPage.settings.grid, c = g.cells, rules = dialGrid.layoutRules, parent = dialGrid.grid.parentElement;
	const titleBelow = c.titlePosition != QDThemes.TitlePosition.over; // a title over the picture takes no room of its own
	const ratio = QDCommon.tileRatio(g); // height : width of a cell
	// The largest cells of that shape the window has room for, by its width or by its height
	let cellWidth = (parent.offsetWidth - 2 * g.margin) / dialGrid.size.columns;
	let cellHeight = (parent.offsetHeight - 2 * g.margin) / dialGrid.size.rows;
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
// Fills the cells of the current page from dialPage.folder. Returns what it could not finish:
//   pending: [{ link, tile }] whose pictures are stored apart and not in memory yet (js/dial.js loads them, then showImages)
//   missing: links of bookmarks with no picture at all, shown loading (js/dial.js has their pictures made)
dialGrid.populateGrid = function(){
	const TileType = QDCommon.TileType, unfinished = { pending: [], missing: [] };
	const cellCount = dialGrid.cellCount(), backShown = dialGrid.isBackShown(), cellsPerPage = cellCount - (backShown ? 1 : 0);
	let linkIndex = 0;
	if(backShown) dialGrid._showBack(dialGrid.grid.getLink(linkIndex++));
	const children = dialPage.folder.children;
	dialGrid.maxPage = Math.max(1, Math.ceil(children.length / cellsPerPage)); // an empty folder still has its first page
	if(dialGrid.page > dialGrid.maxPage) dialGrid.page = dialGrid.maxPage;
	const first = (dialGrid.page - 1) * cellsPerPage;
	for(const tile of children.slice(first, first + cellsPerPage)){
		const link = dialGrid.grid.getLink(linkIndex++);
		if(tile.type == TileType.folder) dialGrid._showFolder(link, tile, unfinished);
		else if(tile.type == TileType.bookmark) dialGrid._showBookmark(link, tile, unfinished);
		else dialGrid._showEmpty(link);
	}
	while(linkIndex < cellCount) dialGrid._showEmpty(dialGrid.grid.getLink(linkIndex++));
	return unfinished;
};
dialGrid._showEmpty = function(link){
	dialGrid._resetTile(link, null, 'is-empty');
	link.removeAttribute('href');
};
// Back: a link to the folder above (a middle click or Ctrl+click opens it in a new tab). A plain click goes back in
// the tab's history when the tab came from that folder, so it isn't there twice; otherwise (the folder was opened in
// a new tab, or from a link) the folder above takes this page's place.
dialGrid._showBack = function(link){
	dialGrid._resetTile(link, null, 'is-back');
	link.lastChild.innerText = QDCommon.text('tileBackTitle');
	const parentPath = dialPage.path.slice(0, dialPage.path.lastIndexOf('/', dialPage.path.length - 2) + 1); // '/Work/Sub/' -> '/Work/'
	link.href = dialGrid.folderAddress(parentPath);
	link.onclick = e => {
		if(e.ctrlKey || e.shiftKey || e.metaKey || e.altKey) return;
		e.preventDefault();
		if(dialGrid._cameFrom(parentPath)) window.history.back();
		else window.location.replace(link.href);
	};
	// The right-click menu goes by what is under the mouse, and Back is no tile to edit or delete: it is no link while the
	// browser looks, so the dial's own menu opens
	link.oncontextmenu = () => {
		const address = link.getAttribute('href');
		link.removeAttribute('href');
		setTimeout(() => { if(link.className == 'is-back' && !link.hasAttribute('href')) link.href = address; }); // Not when drawn again meanwhile
	};
};
// The dial's address for a folder ('/' or '/Work/'); ?bg= lets dialbg.js paint the page's colour before the settings come
dialGrid.folderAddress = function(path){
	const folder = path == '/' ? '' : '&path=' + encodeURIComponent(path.slice(0, -1));
	return '?bg=' + encodeURIComponent(dialPage.settings.backgroundColor) + folder;
};
// Whether the page before this one in the tab is the dial on the folder at path
dialGrid._cameFrom = function(path){
	if(window.history.length < 2 || !document.referrer) return false;
	try {
		const from = new URL(document.referrer);
		return from.origin == window.location.origin && from.pathname == window.location.pathname && dialPage.pathOf(from) == path;
	} catch(e) {
		return false;
	}
};
dialGrid._showFolder = function(link, tile, unfinished){
	dialGrid._resetTile(link, tile, 'is-folder');
	if(tile.__isLoading) dialGrid.showLoading(link);
	else dialGrid._showPicture(link, tile, unfinished);
	link.lastChild.innerText = tile.title;
	dialGrid._openIn(link, dialPage.settings.grid.openFolderMethod);
	link.href = dialGrid.folderAddress(dialPage.path + tile.title + '/');
};
dialGrid._showBookmark = function(link, tile, unfinished){
	dialGrid._resetTile(link, tile, 'is-bookmark');
	if(tile.__isLoading){ // Its picture is being made (Refresh, Capture page, Apply to tiles): the spinner stays through a redraw
		dialGrid.showLoading(link);
	} else if(!dialGrid._showPicture(link, tile, unfinished)){
		dialGrid.showLoading(link);
		unfinished.missing.push(link);
	}
	link.lastChild.innerText = tile.title;
	dialGrid._openIn(link, dialPage.settings.grid.openBookmarkMethod);
	link.href = tile.url;
};
// A cell before it shows `tile` (none: an empty cell or Back): no click or menu handler, opening in this tab, the tile's
// picture mode, and no picture left from the tile it showed before
dialGrid._resetTile = function(link, tile, className){
	link.tile = tile;
	link.className = className;
	link.onclick = link.oncontextmenu = null;
	dialGrid._openIn(link, QDCommon.OpenIn.thisTab);
	const mode = tile ? tile.imageMode ?? QDCommon.defaultImageMode(tile) : QDCommon.ImageMode.inherit;
	QDCommon.applyImageMode(mode, link.firstChild.style);
	if(!tile){
		dialGrid._setPicture(link, null, null);
		link.firstChild.style.backgroundImage = '';
	}
};
dialGrid._openIn = function(link, method){ // method: QDCommon.OpenIn
	if(method == QDCommon.OpenIn.newTab) link.target = '_blank';
	else link.removeAttribute('target');
};
// What a cell shows: the tile whose stored picture it is (id; null for none, or one kept in the tile itself) and
// the picture (src), so the same picture is not set again
dialGrid._setPicture = function(link, id, src){
	link._imageId = id;
	link._imageSrc = src;
};
// A tile's picture in its cell. A picture stored apart that is not in memory yet goes on unfinished.pending.
// Returns false when the tile has no picture yet (and none was tried: '0' means none could be made).
dialGrid._showPicture = function(link, tile, unfinished){
	const style = link.firstChild.style;
	if(!tile.image || tile.image == QDCommon.PictureMark.none){
		dialGrid._setPicture(link, null, null);
		style.backgroundImage = '';
		return tile.image == QDCommon.PictureMark.none;
	}
	if(!QDCommon.hasPicture(tile)){ // Kept in the tile itself
		dialGrid._setPicture(link, null, null);
		style.backgroundImage = QDCommon.toCssUrl(tile.image);
		return true;
	}
	const cached = dialPage.getCachedImage(tile.id); // Stored apart, loaded on demand
	if(cached){ // Already in memory: show it in this same frame (no message, no copy)
		if(link._imageSrc != cached) style.backgroundImage = 'url("' + cached + '")';
		dialGrid._setPicture(link, tile.id, cached);
	} else {
		if(link._imageId != tile.id) style.backgroundImage = '';
		unfinished.pending.push({ link, tile });
	}
	return true;
};
// The pictures populateGrid left pending: images is { tile id: data URL }. A cell that shows another tile by now is left alone.
dialGrid.showImages = function(pending, images){
	for(const entry of pending){
		if(entry.link.tile != entry.tile || !images[entry.tile.id]) continue;
		entry.link._imageId = entry.tile.id;
		entry.link._imageSrc = images[entry.tile.id];
		entry.link.firstChild.style.backgroundImage = 'url("' + images[entry.tile.id] + '")';
	}
};
// The click effect of the settings on a tile (Back, a folder or a bookmark); pointerX, pointerY: the pointer, or none for the middle
dialGrid.showClick = function(link, pointerX, pointerY){
	if(+dialPage.settings.grid.cells.clickEffect && !link.classList.contains('is-empty')) QDTileLook.playClickEffect(link, pointerX, pointerY);
};
// A spinner until the background page sends the new picture. The tile keeps its own class (is-bookmark, is-folder):
// is-loading comes after their rules, so its picture wins; the tile's own picture mode would stretch the spinner. The
// next redraw sets both again (_resetTile).
dialGrid.showLoading = function(link){
	link.classList.add('is-loading');
	QDCommon.applyImageMode(QDCommon.ImageMode.inherit, link.firstChild.style);
	dialGrid._setPicture(link, null, null); // Show the result even if the picture comes back unchanged
	link.firstChild.style.backgroundImage = dialGrid.LOADING_ICON;
};
