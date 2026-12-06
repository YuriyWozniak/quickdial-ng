// The Settings page's live previews (loaded after settings.js): they follow every edit of the form. The background
// and the Back and folder pictures, the sample tiles of the Tiles tab with the click effect, the grid preview of the
// Grid tab, and the theme card the form matches. Form elements are reached by their id, as in settings.js.
app.Previews = {};

app.Previews.SAMPLE_TILE_WIDTH = 152; // px: the sample tiles of the Tiles tab and the theme cards (.qd-tile-slot, css/page.css)
app.Previews.SAMPLE_TILE_MAX_HEIGHT = 200; // px: taller shapes are cut off
// px: the cells of the grid preview (Grid tab) fit in this box, inside its stage (.qd-grid-preview-stage, css/settings.css: 176 px tall, as wide as the side column)
app.Previews.GRID_WIDTH = 256;
app.Previews.GRID_HEIGHT = 150;
app.Previews.GRID_GAP = 2; // px between its cells
app.Previews.GRID_MIN_CELL = 1; // px: a cell is drawn at least this large, however many there are
app.Previews.GRID_CELL_OPACITY = .45; // its cells are the title colour at this opacity
app.Previews.clickEffectStyle = null; // the <style> of the sample tiles' click effect (made by setupTiles)

app.Previews.update = function(){
	if(!app.settings) return;
	const s = app.Form.current();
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
	app.Form.FIELDS.forEach(field => { if(field.nullToggle) document.getElementById(field.id).disabled = document.getElementById(field.nullToggle).checked; });

	TileStage.style.backgroundColor = s.backgroundColor;
	TileStage.style.backgroundImage = dialBackground;
	const ratio = QDCommon.tileRatio(s.grid), Previews = app.Previews;
	QDThemes.paintTile(TileNormal, s.grid.cells, false, ratio, Previews.SAMPLE_TILE_WIDTH, Previews.SAMPLE_TILE_MAX_HEIGHT);
	QDThemes.paintTile(TileHover, s.grid.cells, true, ratio, Previews.SAMPLE_TILE_WIDTH, Previews.SAMPLE_TILE_MAX_HEIGHT);
	Previews.clickEffectStyle.textContent = QDThemes.clickEffectRules('.qd-tile-stage .qd-tile', s.grid.cells.clickEffect, s.grid.cells.titleColorHover).join('\n');
	Previews.markSameAsNormal();
	Previews.paintGrid(s, ratio, dialBackground);
	app.Themes.markCurrent(s);
};

// Tiles: a Hover value that is the same as the Normal one is drawn dashed and grey (.is-same, css/settings.css), so the
// styles that change under the pointer stand out
app.Previews.markSameAsNormal = function(){
	app.Form.FIELDS.filter(field => /^GridCells.+Hover$/.test(field.id) && field.kind != 'bool').forEach(field => {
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
app.Previews.paintGrid = function(s, ratio, dialBackground){
	const Previews = app.Previews, gap = Previews.GRID_GAP, cells = s.grid.cells;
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
	style.width = Math.round(columns * cellWidth + (columns - 1) * gap) + 'px';
	style.height = Math.round(rows * cellHeight + (rows - 1) * gap) + 'px';
	style.backgroundImage = 'linear-gradient(' + color + ', ' + color + ')';
	style.backgroundSize = cellWidth + 'px ' + cellHeight + 'px';
	GridPreviewCaption.textContent = QDCommon.text('settingsGridPreview', QDCommon.countText('countTiles', rows * columns));
};
