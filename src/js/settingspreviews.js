// The Settings page's live previews (loaded after settings.js): they follow every edit of the form. The background
// and the Back and folder pictures, the sample tiles of the Tiles tab with the click effect, the grid preview of the
// Grid tab, and the theme card the form matches. Form elements are reached by their id, as in settings.js.
settingsPage.Previews = {};

settingsPage.Previews.SAMPLE_TILE_WIDTH = 152; // px: the sample tiles of the Tiles tab and the theme cards (.qd-tile-slot, css/page.css)
settingsPage.Previews.SAMPLE_TILE_MAX_HEIGHT = 200; // px: taller shapes are cut off
// px: the cells of the grid preview (Grid tab) fit in this box, inside its stage (.qd-grid-preview-stage, css/settings.css: 176 px tall, as wide as the side column)
settingsPage.Previews.GRID_WIDTH = 256;
settingsPage.Previews.GRID_HEIGHT = 150;
settingsPage.Previews.GRID_GAP = 2; // px between its cells
settingsPage.Previews.GRID_MIN_CELL = 1; // px: a cell is drawn at least this large, however many there are
settingsPage.Previews.GRID_CELL_OPACITY = .45; // its cells are the title colour at this opacity
settingsPage.Previews.clickEffectStyle = null; // the <style> of the sample tiles' click effect (made by setupTiles)

settingsPage.Previews.update = function(){
	if(!settingsPage.settings) return;
	const s = settingsPage.Form.current();
	const dialBackground = QDThemes.background(s.backgroundImage, s.backgroundGradient);
	BackgroundPreview.style.backgroundColor = s.backgroundColor;
	BackgroundPreview.style.backgroundImage = dialBackground;
	QDCommon.applyImageMode(s.backgroundMode, BackgroundPreview.style);
	BackgroundImageClear.disabled = !s.backgroundImage;
	BackgroundGradientRow.hidden = !s.backgroundGradient;
	GridBackPreview.style.backgroundImage = s.grid.backIcon || 'none';
	QDCommon.applyImageMode(s.grid.backIconMode, GridBackPreview.style);
	GridFolderPreview.style.backgroundImage = s.grid.folderIcon || 'none';
	QDCommon.applyImageMode(s.grid.folderIconMode, GridFolderPreview.style);
	QDUI.setAccent(s.accentColor); // this window shows the accent right away

	// "None" / "Default" switch off the colour next to them
	settingsPage.Form.FIELDS.forEach(field => { if(field.nullToggle) document.getElementById(field.id).disabled = document.getElementById(field.nullToggle).checked; });

	TileStage.style.backgroundColor = s.backgroundColor;
	TileStage.style.backgroundImage = dialBackground;
	const ratio = QDCommon.tileRatio(s.grid), Previews = settingsPage.Previews;
	QDTileLook.paintTile(TileNormal, s.grid.cells, false, ratio, Previews.SAMPLE_TILE_WIDTH, Previews.SAMPLE_TILE_MAX_HEIGHT);
	QDTileLook.paintTile(TileHover, s.grid.cells, true, ratio, Previews.SAMPLE_TILE_WIDTH, Previews.SAMPLE_TILE_MAX_HEIGHT);
	Previews.clickEffectStyle.textContent = QDTileLook.clickEffectRules('.qd-tile-stage .qd-tile', s.grid.cells.clickEffect, s.grid.cells.titleColorHover).join('\n');
	Previews.markSameAsNormal();
	Previews.paintGrid(s, ratio, dialBackground);
	settingsPage.Themes.markCurrent(s);
};

// Tiles: a Hover value that is the same as the Normal one is drawn dashed and grey (.is-same, css/settings.css), so the
// styles that change under the pointer stand out
settingsPage.Previews.markSameAsNormal = function(){
	settingsPage.Form.FIELDS.filter(field => /^GridCells.+Hover$/.test(field.id) && field.kind != 'bool').forEach(field => {
		const hover = document.getElementById(field.id), normal = document.getElementById(field.id.replace(/Hover$/, ''));
		const isNone = id => !!id && document.getElementById(id).checked; // "None" on: no colour, whatever the swatch shows
		const hoverNone = isNone(field.nullToggle), normalNone = isNone(field.nullToggle && field.nullToggle.replace(/Hover$/, ''));
		const same = hoverNone || normalNone ? hoverNone == normalNone : hover.value.toLowerCase() == normal.value.toLowerCase();
		(hover.closest('.qd-number') || hover).classList.toggle('is-same', same);
	});
};

// Grid: the page's cells in their rows, columns and shape on the dial's background, as large as the box allows; each
// cell is drawn in the titles' colour, see-through: the theme keeps that readable on its background (a border colour
// may not be, like Classic's dark grey)
settingsPage.Previews.paintGrid = function(s, ratio, dialBackground){
	const Previews = settingsPage.Previews, gap = Previews.GRID_GAP, cells = s.grid.cells;
	const rows = Math.max(1, +s.grid.rows || 1), columns = Math.max(1, +s.grid.columns || 1);
	let cellWidth = (Previews.GRID_WIDTH - (columns - 1) * gap) / columns, cellHeight = cellWidth * ratio;
	if(rows * cellHeight + (rows - 1) * gap > Previews.GRID_HEIGHT){
		cellHeight = (Previews.GRID_HEIGHT - (rows - 1) * gap) / rows;
		cellWidth = cellHeight / ratio;
	}
	cellWidth = Math.max(Previews.GRID_MIN_CELL, cellWidth);
	cellHeight = Math.max(Previews.GRID_MIN_CELL, cellHeight);
	const color = QDThemes.rgba(cells.titleColor, Previews.GRID_CELL_OPACITY);
	GridPreview.style.backgroundColor = s.backgroundColor;
	GridPreview.style.backgroundImage = dialBackground;
	const style = GridPreviewCells.style;
	const width = Math.round(columns * cellWidth + (columns - 1) * gap), height = Math.round(rows * cellHeight + (rows - 1) * gap);
	style.width = width + 'px';
	style.height = height + 'px';
	style.backgroundImage = 'linear-gradient(' + color + ', ' + color + ')';
	style.backgroundSize = cellWidth + 'px ' + cellHeight + 'px';
	Previews.paintGridLines(s.grid.lines, { rows, columns, cellWidth, cellHeight, width, height });
	GridPreviewCaption.textContent = QDCommon.text('settingsTilesOnPage', QDCommon.countText('countTiles', rows * columns));
};

// Grid: the lines between the cells (grid.lines) over the grid preview, in the middle of the gaps between its cells
// (the cells are spread over the box by background-repeat: space). The preview is a few times smaller than the dial,
// so a line is at most as wide as a gap; "While dragging" is drawn like "Always". The lines' settings are dimmed when
// no lines are shown.
settingsPage.Previews.GRID_LINE_DASHES = { // the SVG stroke-dasharray of each QDThemes.LineStyle, in line widths
	[QDThemes.LineStyle.dashed]: [3, 2],
	[QDThemes.LineStyle.dotted]: [0, 2] // with round line ends: dots
};
settingsPage.Previews.GRID_LINE_FIELDS = ['GridLinesStyle', 'GridLinesColor', 'GridLinesWidth', 'GridLinesOpacity', 'GridLinesFrame'];
settingsPage.Previews.SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
// grid: the preview's rows and columns, the size of a cell, and the size of the cells' box (width, height)
settingsPage.Previews.paintGridLines = function(lines, grid){
	const Previews = settingsPage.Previews, svg = GridPreviewLines, isShown = +lines.show != QDThemes.GridLines.never;
	for(const id of Previews.GRID_LINE_FIELDS) document.getElementById(id).disabled = !isShown;
	svg.replaceChildren();
	if(!isShown) return;
	const { width, height } = grid;
	const strokeWidth = Math.min(+lines.width || 1, Previews.GRID_GAP), dashes = Previews.GRID_LINE_DASHES[+lines.style];
	const edges = (count, cellSize, size) => { // the middle of each gap between `count` cells of cellSize spread over size
		const step = count > 1 ? (size - cellSize) / (count - 1) : 0;
		return Array.from({ length: count - 1 }, (unused, i) => i * step + (step + cellSize) / 2);
	};
	const path = edges(grid.columns, grid.cellWidth, width).map(x => 'M' + x + ' 0V' + height)
		.concat(edges(grid.rows, grid.cellHeight, height).map(y => 'M0 ' + y + 'H' + width));
	if(lines.frame){
		const inset = strokeWidth / 2;
		path.push('M' + inset + ' ' + inset + 'H' + (width - inset) + 'V' + (height - inset) + 'H' + inset + 'Z');
	}
	const line = document.createElementNS(Previews.SVG_NAMESPACE, 'path');
	line.setAttribute('d', path.join(''));
	line.setAttribute('fill', 'none');
	line.setAttribute('stroke', QDThemes.rgba(lines.color, lines.opacity));
	line.setAttribute('stroke-width', strokeWidth);
	if(dashes){
		line.setAttribute('stroke-dasharray', dashes.map(length => length * strokeWidth).join(' '));
		line.setAttribute('stroke-linecap', +lines.style == QDThemes.LineStyle.dotted ? 'round' : 'butt');
	}
	svg.appendChild(line);
};
