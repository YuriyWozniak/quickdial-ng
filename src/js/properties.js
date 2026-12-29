// The Properties popup of a tile (in a frame on the dial). Form elements are reached by their id (window.Title...).
/* exported propertiesPage */
// eslint-disable-next-line no-var -- a window property, like on the other pages
var propertiesPage = {};

// What the window is editing beside the form's own fields: the tile's picture
propertiesPage.edited = {
	picture: null, // A CSS "url(...)" value, a data URL, or null
	source: QDCommon.ImageSource.page, // Where it comes from (QDCommon.ImageSource): saved with it
	capturesPage: false // Page chosen for a tile whose picture isn't a screenshot: the page is captured once saved
};
propertiesPage.saved = null; // The tile's fields (propertiesPage.fields) as the window opened with them, or as it last saved them
propertiesPage.iconSearch = null; // { url, found }: the last search for the site's icons, kept so choosing Site icon again doesn't download them again

document.addEventListener('DOMContentLoaded', () => {
	QDUI.localize();
	propertiesPage.init();
});

propertiesPage.init = function(){
	document.addEventListener('keydown', e => {
		if(e.key == 'Escape') QDUI.closePopup();
		else if(e.key == 'Enter' && [Title, Url, GridRows, GridColumns].includes(e.target)){ e.preventDefault(); BtnOk.onclick(); }
	});
	propertiesPage.changes = QDUI.trackChanges(BtnApply, Status, null, () => QDCommon.text('statusUnsaved') + ' · ' + QDCommon.text('propertiesKeysHint'));
	QDClient.getSettings().then(settings => {
		propertiesPage.settings = settings;
		QDUI.setAccent(settings.accentColor);
		propertiesPage.paintPreview(false);
		return QDClient.getTileById(new URL(window.location).searchParams.get('id'));
	}).then(tile => {
		if(!tile){ propertiesPage.showDeleted(); return; }
		return Promise.all([QDClient.getImages([tile.id]), QDClient.getTileFolders(tile.id)]).then(([images, folders]) => { // Images are stored separately: get this one
			if(QDCommon.hasPicture(tile)) tile.image = images[tile.id] || null;
			propertiesPage.initTile(tile, folders);
			propertiesPage.changes.start();
		});
	});
	QDClient.listen({
		[QDCommon.Commands.tilesChanged]: () => { // The tiles changed: is this one still there?
			if(!propertiesPage.tile || propertiesPage.deleted) return;
			QDClient.getTileById(propertiesPage.tile.id).then(tile => { if(!tile) propertiesPage.showDeleted(); });
		}
	});
	propertiesPage.initButtons();
};

// The tile was deleted (in another tab, or its bookmark in the Library) before or while this window was open:
// nothing left to edit or save, only Close.
propertiesPage.showDeleted = function(){
	propertiesPage.deleted = true;
	HeaderSubtitle.textContent = QDCommon.text('propertiesTileGone');
	HeaderSubtitle.title = '';
	document.querySelector('main').hidden = true;
	BtnApply.hidden = BtnOk.hidden = true;
	BtnCancel.textContent = QDCommon.text('buttonClose');
	BtnCancel.focus(); // First: leaving an edited field fires its change event, which marks the form as changed
	Status.classList.remove('is-dirty', 'is-saved');
	Status.textContent = QDCommon.text('propertiesTileDeleted');
	QDUI.fitPopup();
};

// The tile as the dial draws it, on the dial's background, PREVIEW_WIDTH px wide (the tile's shape gives its height, at most
// PREVIEW_MAX_HEIGHT px): its border, corners, title and shadow come from the settings; under the pointer it shows its
// hover style
propertiesPage.PREVIEW_WIDTH = 220;
propertiesPage.PREVIEW_MAX_HEIGHT = 200;
propertiesPage.paintPreview = function(hover){
	const settings = propertiesPage.settings;
	if(!settings) return; // not read yet
	TileStage.style.backgroundColor = settings.backgroundColor;
	TileStage.style.backgroundImage = QDThemes.background(settings.backgroundImage, settings.backgroundGradient);
	QDTileLook.paintTile(TilePreview, settings.grid.cells, hover, QDCommon.tileRatio(settings.grid), propertiesPage.PREVIEW_WIDTH, propertiesPage.PREVIEW_MAX_HEIGHT);
};

propertiesPage.showImage = function(){
	const isFolder = propertiesPage.tile.type == QDCommon.TileType.folder;
	const picture = propertiesPage.edited.picture;
	let css = QDCommon.toCssUrl(picture); // tile pictures are data URLs; folder defaults are already url(...)
	if(!css && isFolder) css = propertiesPage.settings.grid.folderIcon;
	ImagePreview.style.backgroundImage = css || 'none';
	ImageEmpty.hidden = !!css;
	let mode = +ImageMode.value;
	if(mode == QDCommon.ImageMode.inherit){ // what "Default" means on the dial
		mode = QDCommon.defaultImageMode({ type: propertiesPage.tile.type, image: picture, imageSource: propertiesPage.edited.source });
		if(mode == QDCommon.ImageMode.inherit) mode = isFolder ? propertiesPage.settings.grid.folderIconMode : QDCommon.ImageMode.stretch;
	}
	QDCommon.applyImageMode(mode, ImagePreview.style);
	ImageDefault.disabled = isFolder && !picture;
};

// folders: the names of the folders the tile is in, below the dial's own folder (none on the dial's first page)
propertiesPage.initTile = function(tile, folders){
	propertiesPage.tile = tile;
	const isFolder = tile.type == QDCommon.TileType.folder;
	Title.value = tile.title;
	TileTitle.textContent = tile.title;
	ImageMode.value = tile.imageMode ?? QDCommon.ImageMode.inherit;
	IconBookmark.toggleAttribute('hidden', isFolder); // SVG elements have no .hidden property
	IconFolder.toggleAttribute('hidden', !isFolder);
	HeaderTitle.textContent = QDCommon.text(isFolder ? 'propertiesFolder' : 'propertiesBookmark');
	SourcePageOption.hidden = SourceSiteIconOption.hidden = isFolder; // A folder's picture is an icon, a file or the default folder picture
	if(isFolder){
		HeaderSubtitle.textContent = tile.title || QDCommon.text('propertiesFolderUntitled');
		TitleLockBox.hidden = true;
		ImageLockRow.hidden = true;
		UrlRow.hidden = true;
		propertiesPage.showOwnGrid(tile);
	} else {
		let host = '';
		try { host = new URL(tile.url).host; } catch(e) {}
		HeaderSubtitle.textContent = host || tile.url || '';
		HeaderSubtitle.title = tile.url || '';
		TitleLocked.checked = (tile.titleLocked == true);
		ImageLocked.checked = (tile.imageLocked == true);
		ImageDefault.hidden = true;
		Url.value = tile.url;
	}
	if(folders && folders.length) HeaderSubtitle.textContent = QDCommon.text('propertiesNameInFolders', HeaderSubtitle.textContent, folders.join(' › '));
	Object.assign(propertiesPage.edited, { picture: propertiesPage.originalPicture(), source: propertiesPage.originalSource() });
	propertiesPage.saved = propertiesPage.fields();
	propertiesPage.Icons.useThemeColors(propertiesPage.settings);
	propertiesPage.showImage();
	propertiesPage.showSource();
	QDUI.fitPopup();
	setTimeout(() => { Title.focus(); Title.select(); }, 0);
};

// A folder's own rows and columns, or none (the switch off): the fields then hold those of Settings, to start from
propertiesPage.showOwnGrid = function(tile){
	for(const [element, path] of [[GridRows, 'grid.rows'], [GridColumns, 'grid.columns']]) Object.assign(element, QDCommon.NUMBER_LIMITS[path]);
	const { rows, columns } = QDCommon.gridSize(propertiesPage.settings.grid, tile);
	GridRows.value = rows;
	GridColumns.value = columns;
	OwnGrid.checked = !!tile.grid;
	OwnGridSize.hidden = !tile.grid;
	OwnGridRow.hidden = false;
};
// What the folder gets: its own rows and columns, shown as they are saved (within their limits; Settings' for an empty
// field), or null for those of Settings
propertiesPage.readOwnGrid = function(){
	if(!OwnGrid.checked) return null;
	const { rows, columns } = propertiesPage.settings.grid;
	const size = QDCommon.cleanGridSize({ rows: GridRows.value || rows, columns: GridColumns.value || columns });
	GridRows.value = size.rows;
	GridColumns.value = size.columns;
	return size;
};

// The tile's fields as the window shows them, each as Tiles.updateTile takes it; `picture` holds those saved together
propertiesPage.fields = function(){
	const isFolder = propertiesPage.tile.type == QDCommon.TileType.folder, { picture, source } = propertiesPage.edited;
	const fields = { title: Title.value, imageMode: +ImageMode.value,
		// Stored as a plain data URL: the dial adds url("...") itself. A folder without a picture of its own shows the default one.
		picture: { image: QDCommon.fromCssUrl(picture), imageSource: isFolder && !picture ? QDCommon.ImageSource.page : source } };
	if(isFolder) return Object.assign(fields, { grid: propertiesPage.readOwnGrid() });
	// The address as New bookmark takes it: "example.com" gets https://
	return Object.assign(fields, { titleLocked: TitleLocked.checked, imageLocked: ImageLocked.checked, url: QDCommon.toAddress(Url.value) });
};
// Of `fields`, what differs from propertiesPage.saved. Only that is sent: a title or picture the tile got meanwhile (Refresh, the
// page captured after Apply, another tab) is not put back to what this window showed.
propertiesPage.changedFields = function(fields){
	const differs = name => JSON.stringify(fields[name]) != JSON.stringify(propertiesPage.saved[name]);
	const value = {};
	for(const name in fields) if(name != 'picture' && differs(name)) value[name] = fields[name];
	if(differs('picture') || propertiesPage.edited.capturesPage){
		Object.assign(value, fields.picture, { capturePage: propertiesPage.edited.capturesPage });
		if('imageLocked' in fields) value.imageLocked = fields.imageLocked; // A kept picture is replaced only with its lock sent too (updateTile)
	}
	return value;
};
propertiesPage.save = function(onSaved){ // Apply and OK; onSaved() runs once the tile has the change
	if(!propertiesPage.tile || propertiesPage.deleted) return;
	const isFolder = propertiesPage.tile.type == QDCommon.TileType.folder;
	const fields = propertiesPage.fields();
	if(!isFolder && !fields.url){ // Empty, or not an address a tile can have: nothing is saved
		Url.classList.add('is-invalid');
		Url.focus();
		return;
	}
	if(!isFolder) Url.value = fields.url; // The address as it is saved
	QDClient.updateTile(propertiesPage.tile.id, propertiesPage.changedFields(fields)).then(found => {
		if(found === false){ propertiesPage.showDeleted(); return; }
		propertiesPage.saved = fields;
		propertiesPage.changes.markSaved();
		if(propertiesPage.edited.capturesPage){ // Asked once: the screenshot replaces the picture in the background
			propertiesPage.edited.capturesPage = false;
			SourceHint.textContent = '';
		}
		if(onSaved) onSaved();
	});
};

// ---------- where the picture comes from: Page, Site icon (one of the site's icons, or a letter tile), Icon (js/iconpicker.js) or File ----------
propertiesPage.ICON_CHOICE_WIDTH = 64; // Width of an icon to choose from, in pixels (its height follows the tiles' shape); see .qd-icon-choice-img
propertiesPage.VECTOR_LABEL = 'SVG'; // Shown under an SVG icon instead of a size: it has none
// The picture the tile had when this window opened
propertiesPage.originalPicture = function(){
	const image = propertiesPage.tile.image;
	return (image && image != QDCommon.PictureMark.none) ? image : null;
};
propertiesPage.originalSource = () => propertiesPage.tile.imageSource == null ? QDCommon.ImageSource.page : propertiesPage.tile.imageSource;
propertiesPage.sourceOptions = () => [SourcePageOption, SourceSiteIconOption, SourceIconOption, SourceFileOption];
propertiesPage.hideChoices = function(){ // Neither the site's icons nor the icon picker
	IconList.hidden = true;
	IconPicker.hidden = true;
};

// Presses the tab of a source: the one in use, or `shown` (Site icon while the icons are being found, File while a
// file is being chosen). File's panel (its Choose button) shows with its tab; the others' panels show themselves.
propertiesPage.showSource = function(shown){
	const ImageSource = QDCommon.ImageSource;
	let pressed = shown == null ? propertiesPage.edited.source : shown;
	if(pressed == ImageSource.letter) pressed = ImageSource.siteIcon; // A letter tile is one of the Site icon choices
	for(const option of propertiesPage.sourceOptions()) option.setAttribute('aria-pressed', String(+option.dataset.source == pressed));
	ImageChooseRow.hidden = pressed != ImageSource.file;
};
propertiesPage.chooseSource = function(chosen){
	const ImageSource = QDCommon.ImageSource;
	if(chosen == ImageSource.file){ // The source becomes File once a picture is chosen (QDUI.imagePicker below)
		propertiesPage.hideChoices();
		SourceHint.textContent = '';
		propertiesPage.showSource(ImageSource.file);
		QDUI.fitPopup();
		ImageFile.click();
		return;
	}
	if(chosen == ImageSource.siteIcon){
		propertiesPage.showSiteIcons();
		return;
	}
	if(chosen == ImageSource.icon){
		propertiesPage.Icons.show();
		return;
	}
	// Page: the tile's screenshot, or one to be taken once saved
	propertiesPage.usePictureAlone(propertiesPage.originalPicture(), ImageSource.page, propertiesPage.originalSource() != ImageSource.page);
};
// The tile's picture becomes `newPicture`, from `newSource` (capture: the page is captured once saved): shown, and saved
// with Apply or OK. Every choice of a picture comes here.
propertiesPage.usePicture = function(newPicture, newSource, capture = false){
	const { picture, source, capturesPage } = propertiesPage.edited;
	const changed = newPicture !== picture || newSource != source || capture != capturesPage;
	Object.assign(propertiesPage.edited, { picture: newPicture, source: newSource, capturesPage: capture });
	propertiesPage.showImage();
	propertiesPage.showSource();
	if(changed) propertiesPage.changes.mark();
};
// The same for a choice with no list of its own to choose from (Page, File, Revert, Default): the site's icons and the
// icon picker close, and the hint says only whether the page is captured
propertiesPage.usePictureAlone = function(newPicture, newSource, capture = false){
	propertiesPage.hideChoices();
	SourceHint.textContent = capture ? QDCommon.text('propertiesPageHint') : '';
	propertiesPage.usePicture(newPicture, newSource, capture);
	QDUI.fitPopup();
};
// Site icon: the site's icons to choose from, best first, and a letter tile. Coming from another source, the best is
// chosen at once; a tile that has an icon already keeps it until another is chosen.
propertiesPage.showSiteIcons = function(){
	const ImageSource = QDCommon.ImageSource;
	const url = QDCommon.toAddress(Url.value) || Url.value.trim(); // "example.com" is searched as a web address
	if(!propertiesPage.iconSearch || propertiesPage.iconSearch.url != url) propertiesPage.iconSearch = { url, found: QDClient.findSiteIcons(url, Title.value) };
	const search = propertiesPage.iconSearch;
	IconList.replaceChildren();
	IconPicker.hidden = true;
	IconList.hidden = false;
	SourceHint.textContent = QDCommon.text('propertiesIconsSearching');
	propertiesPage.showSource(ImageSource.siteIcon);
	QDUI.fitPopup();
	search.found.then(found => {
		if(propertiesPage.iconSearch != search || IconList.hidden || propertiesPage.deleted) return; // Another address, or another source chosen meanwhile
		const choices = found.icons.map(icon => ({ picture: icon.picture, source: ImageSource.siteIcon,
			label: icon.isVector ? propertiesPage.VECTOR_LABEL : QDCommon.text('propertiesIconSize', icon.width) }));
		if(found.letter) choices.push({ picture: found.letter, source: ImageSource.letter, label: QDCommon.text('propertiesIconLetter') });
		propertiesPage.iconChoices = choices;
		IconList.replaceChildren(...choices.map(propertiesPage.iconChoiceButton));
		SourceHint.textContent = found.icons.length ? '' : QDCommon.text('propertiesIconsNone');
		const isIconAlready = [ImageSource.siteIcon, ImageSource.letter].includes(propertiesPage.edited.source);
		if(!isIconAlready && choices.length) propertiesPage.useIconChoice(choices[0]);
		else propertiesPage.showIconChoices();
		QDUI.fitPopup();
	});
};
propertiesPage.iconChoices = []; // What the buttons of IconList stand for, in their order: { picture, source, label }
propertiesPage.iconChoiceButton = function(choice, index){
	const button = document.createElement('button');
	button.type = 'button';
	button.className = 'qd-icon-choice';
	button.dataset.index = String(index);
	const image = document.createElement('span');
	image.className = 'qd-icon-choice-img';
	image.style.height = Math.round(propertiesPage.ICON_CHOICE_WIDTH * QDCommon.tileRatio(propertiesPage.settings.grid)) + 'px';
	image.style.backgroundImage = QDCommon.toCssUrl(choice.picture) || 'none';
	const label = document.createElement('span');
	label.textContent = choice.label;
	button.append(image, label);
	button.onclick = () => propertiesPage.useIconChoice(choice);
	return button;
};
propertiesPage.useIconChoice = function(choice){
	propertiesPage.usePicture(choice.picture, choice.source);
	propertiesPage.showIconChoices();
};
propertiesPage.showIconChoices = function(){ // Presses the icon in use, if it is one of them
	for(const button of IconList.querySelectorAll('button')){
		const choice = propertiesPage.iconChoices[+(button.dataset.index || 0)];
		button.setAttribute('aria-pressed', String(choice.picture == propertiesPage.edited.picture));
	}
};
propertiesPage.useFile = function(webp){ // A picture from a file, dropped or pasted
	propertiesPage.usePictureAlone(webp, QDCommon.ImageSource.file);
};

propertiesPage.initButtons = function(){
	BtnOk.onclick = function(){ propertiesPage.save(QDUI.closePopup); };
	BtnApply.onclick = function(){ propertiesPage.save(); };
	BtnCancel.onclick = BtnClose.onclick = function(){ QDUI.closePopup(); };
	Url.addEventListener('input', () => { Url.classList.remove('is-invalid'); });
	Title.addEventListener('input', () => { TileTitle.textContent = Title.value; });
	TilePreview.addEventListener('mouseenter', () => { propertiesPage.paintPreview(true); });
	TilePreview.addEventListener('mouseleave', () => { propertiesPage.paintPreview(false); });

	OwnGrid.onchange = function(){
		OwnGridSize.hidden = !OwnGrid.checked;
		QDUI.fitPopup();
	};
	ImageMode.onchange = function(){ propertiesPage.showImage(); };
	ImageReset.onclick = function(){ // Back to the picture the tile had when this window opened
		propertiesPage.usePictureAlone(propertiesPage.originalPicture(), propertiesPage.originalSource());
	};
	for(const option of propertiesPage.sourceOptions()) option.onclick = () => propertiesPage.chooseSource(+(option.dataset.source || 0));
	ImageDefault.onclick = function(){ // Folders only: use the folder picture from the settings
		propertiesPage.usePictureAlone(null, QDCommon.ImageSource.page);
	};
	propertiesPage.Icons.init();
	QDUI.imagePicker(ImageFile, ImageChoose, dataUrl => {
		QDCommon.toWebp(dataUrl, QDCommon.IMAGE_MAX_SIZE).then(propertiesPage.useFile); // Store uploads as compact WebP
	});
	QDUI.imageDrop(ImageZone, ImageFile, { paste: true });
};
