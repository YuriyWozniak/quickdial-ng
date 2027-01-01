// The Settings page (its own tab). Form elements are reached by their id (window.BtnApply...).
// settingsPage.init sets up each tab with its own function (setupPage, setupGrid, setupTiles; Themes.setup in js/settingsthemes.js,
// Backup.setup in js/settingsbackup.js). The form fields and the pictures, and how they are copied to and from the
// settings, are settingsPage.Form (js/settingsform.js); the live previews are settingsPage.Previews (js/settingspreviews.js).
/* exported settingsPage */
// eslint-disable-next-line no-var -- a window property, like on the other pages
var settingsPage = {};

// Times of this page
const DOWNLOAD_URL_LIFETIME = 1000; // ms a downloaded file's object URL is kept

document.addEventListener('DOMContentLoaded', () => {
	settingsPage.init();
});

settingsPage.init = function(){
	// Settings has its own tab (opened from the toolbar button, the dial's menu or Firefox's Add-ons page)
	QDUI.localize();
	settingsPage.Form.setNumberLimits();
	try { Version.textContent = QDCommon.text('settingsVersion', browser.runtime.getManifest().version); } catch(e) { Version.textContent = ''; }
	for(const tab of Tabs.querySelectorAll('[role=tab]')) tab.title = tab.textContent.trim(); // a narrow window shows only the icons
	settingsPage.tabs = QDUI.initTabs(Tabs, btn => {
		const panel = btn.getAttribute('aria-controls');
		Content.scrollTop = 0;
		PanelTitle.textContent = btn.textContent.trim();
		QDUI.setRichText(PanelIntro, QDCommon.text(document.getElementById(panel).dataset.i18nIntro)); // what the section is about (data-i18n-intro)
		ThemesTools.hidden = panel != 'TabThemes';
		history.replaceState(null, '', '?tab=' + btn.id.replace(/^Tab|Button$/g, '').toLowerCase()); // a reload stays on this section
	});
	settingsPage.changes = QDUI.trackChanges(BtnApply, Status, BtnDiscard, settingsPage.Form.describeChanges);
	settingsPage.setupActions();
	settingsPage.setupPage();
	settingsPage.setupGrid();
	settingsPage.setupTiles();
	settingsPage.Themes.setup();
	settingsPage.Backup.setup();
	// Live previews follow every edit: its input event (a change event comes after it, with nothing new)
	document.addEventListener('input', settingsPage.Previews.update);

	settingsPage.load();
	settingsPage.listen();
	settingsPage.showSection(new URLSearchParams(location.search).get('tab'));
};

// Apply: the form's settings go to the background page. The footer says "applied" once they are stored, and that
// they could not be saved otherwise (the dial uses them all the same; Apply tries again). Pictures go only when they
// changed. One Apply at a time: Apply (or Ctrl+S) pressed while the previous one waits for its save applies the form
// as soon as that save is answered. Settings changed meanwhile (this Apply's own, or another window's) are shown then.
// Another bookmarks folder is asked about first (rootConfirmed: it was): Cancel applies nothing and leaves the form as it is.
settingsPage.apply = function(rootConfirmed){
	if(!settingsPage.settings || !settingsPage.changes.isDirty() || settingsPage.askingRoot) return;
	if(settingsPage.applying){
		settingsPage.applyAgain = true;
		return;
	}
	const root = settingsPage.Form.current().grid.root;
	if(root != settingsPage.settings.grid.root && rootConfirmed !== true){
		settingsPage.askingRoot = true;
		settingsPage.confirmRoot(settingsPage.settings.grid.root, root).then(ok => {
			settingsPage.askingRoot = false;
			if(ok) settingsPage.apply(true);
		});
		return;
	}
	settingsPage.applying = true;
	const applied = Object.fromEntries(settingsPage.Form.PICTURE_PATHS.map(path => [path, QDCommon.getPath(settingsPage.settings, path)]));
	settingsPage.Form.read(settingsPage.settings);
	settingsPage.Form.fill(settingsPage.settings); // a number beyond its limits shows as it is stored
	QDClient.setSettings(settingsPage.Form.toSend(applied)).then(() => {
		settingsPage.changes.markSaved(QDCommon.text('statusAppliedToDial'));
		if(settingsPage.Form.countChanges()) settingsPage.changes.mark(); // edited again meanwhile
	}, () => settingsPage.changes.markFailed(QDCommon.text('statusNotSaved'))).then(settingsPage.applyAnswered);
};
// The tiles of the folder shown now lose their pictures when the dial shows another one (the background page removes
// them: Messages._setSettings). Resolves true to go on.
settingsPage.confirmRoot = function(oldRoot, newRoot){
	return QDUI.dialog({ title: QDCommon.text('rootChangeTitle'), message: QDCommon.text('rootChangeMessage', newRoot, oldRoot),
		okText: QDCommon.text('rootChangeButton'), danger: true }).then(ok => !!ok);
};
settingsPage.applyAnswered = function(){
	settingsPage.applying = false;
	if(settingsPage.applyAgain){
		settingsPage.applyAgain = false;
		settingsPage.apply();
	}
	if(!settingsPage.applying && settingsPage.settingsChangedMeanwhile){
		settingsPage.settingsChangedMeanwhile = false;
		settingsPage.showChangedSettings();
	}
};
// The buttons below every tab: Apply (also Ctrl+S), Discard changes, Open the dial; closing the tab with changes not applied asks first
settingsPage.setupActions = function(){
	BtnApply.onclick = () => { settingsPage.apply(); };
	BtnDiscard.onclick = function(){
		settingsPage.Form.fill(settingsPage.settings);
		settingsPage.Previews.update();
		ThemeStatus.hidden = true;
		settingsPage.changes.markDiscarded(QDCommon.text('statusDiscarded'));
	};
	BtnOpenDial.onclick = function(){
		browser.tabs.create({ url: QDCommon.DIAL_PAGE });
	};
	document.addEventListener('keydown', e => {
		if((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() == 's'){ e.preventDefault(); BtnApply.onclick(); }
	});
	window.addEventListener('beforeunload', e => {
		if(settingsPage.changes.isDirty()){ e.preventDefault(); e.returnValue = ''; }
	});
};
// A picture picked, dropped or cleared: fn(value) stores it, then the previews and the Apply button follow.
// The settings hold pictures as url("...") values.
settingsPage.pictureEdit = fn => value => { fn(value); settingsPage.Form.forget(); settingsPage.Previews.update(); settingsPage.changes.mark(); };
// A picture chosen or dropped: re-encoded as compact WebP of at most maxSize pixels (as in Properties, see
// QDCommon.toWebp), then stored by store(url("...")). When a second picture is chosen before the first one is
// ready, only the second is kept.
settingsPage.picturePicked = (store, maxSize) => {
	let latest = 0;
	return dataUrl => {
		const pick = ++latest;
		QDCommon.toWebp(dataUrl, maxSize).then(webp => {
			if(pick == latest) settingsPage.pictureEdit(store)(QDCommon.toCssUrl(webp));
		});
	};
};
// Tab Page: the languages, the background picture (the rest of the tab is plain form fields, settingsPage.Form.FIELDS)
settingsPage.setupPage = function(){
	const pictures = settingsPage.Form.shownPictures;
	settingsPage.setupLanguages();
	QDUI.imagePicker(BackgroundImageFile, BackgroundImageChoose, settingsPage.picturePicked(css => { pictures.backgroundImage = css; }, QDCommon.BACKGROUND_MAX_SIZE));
	QDUI.imageDrop(BackgroundZone, BackgroundImageFile);
	BackgroundImageClear.onclick = settingsPage.pictureEdit(() => { pictures.backgroundImage = null; });
	BackgroundGradientClear.onclick = settingsPage.pictureEdit(() => { pictures.backgroundGradient = null; });
};
// The Language list: "Same as Firefox (its language)", then every language in its own name, in alphabetical order
settingsPage.setupLanguages = function(){
	const names = QDCommon.LANGUAGES;
	LanguageBrowser.textContent = QDCommon.text('settingsLanguageBrowser') + ' (' + names[settingsPage.firefoxLanguage()] + ')';
	Object.keys(names).sort((a, b) => names[a].localeCompare(names[b])).forEach(code => {
		const option = new Option(names[code], code);
		option.lang = code.replace('_', '-'); // read out in its own language
		Language.add(option);
	});
};
// The language Firefox shows the extension in: its own if there are texts for it ('pt-BR', or 'uk' for 'uk-UA'), otherwise English
settingsPage.firefoxLanguage = function(){
	const uiLanguage = browser.i18n.getUILanguage().replace('-', '_'), codes = Object.keys(QDCommon.LANGUAGES);
	return codes.find(c => c.toLowerCase() == uiLanguage.toLowerCase()) || codes.find(c => c.split('_')[0] == uiLanguage.split('_')[0].toLowerCase()) || 'en';
};
// Tab Grid: the Back and folder pictures
settingsPage.setupGrid = function(){
	const pictures = settingsPage.Form.shownPictures;
	const picked = name => settingsPage.picturePicked(css => { pictures[name] = css; }, QDCommon.IMAGE_MAX_SIZE);
	QDUI.imagePicker(GridBackImageFile, GridBackImageFile.previousElementSibling, picked('grid.backIcon'));
	QDUI.imagePicker(GridFolderImageFile, GridFolderImageFile.previousElementSibling, picked('grid.folderIcon'));
	QDUI.imageDrop(GridBackZone, GridBackImageFile);
	QDUI.imageDrop(GridFolderZone, GridFolderImageFile);
	GridBackImageReset.onclick = settingsPage.pictureEdit(() => { pictures['grid.backIcon'] = QDCommon.BACK_ICON; });
	GridFolderImageReset.onclick = settingsPage.pictureEdit(() => { pictures['grid.folderIcon'] = QDCommon.FOLDER_ICON; });
};
// Tab Tiles: Tile | Title above the style table (which of its rows are shown, with a line on what that part of a tile
// is: data-i18n-hint of its button), the title fonts (an imported theme's font is added when the form is filled,
// settingsPage.Form.fill) and the click effect preview: it plays on the Hover sample when another effect is picked, and on a sample
// tile when it is clicked
settingsPage.setupTiles = function(){
	const parts = [TilesPartTile, TilesPartTitle];
	parts.forEach(part => {
		part.onclick = () => {
			for(const button of parts){
				button.setAttribute('aria-pressed', String(button === part));
				document.getElementById(button.getAttribute('aria-controls')).hidden = button !== part;
			}
			TilesPartHint.dataset.i18n = part.dataset.i18nHint; // kept, so the hint follows a change of the language too
			QDUI.setRichText(TilesPartHint, QDCommon.text(part.dataset.i18nHint));
		};
	});
	QDThemeList.FONTS.forEach(font => { GridCellsTitleFont.add(new Option(font.label, font.value)); });
	settingsPage.Previews.clickEffectStyle = document.head.appendChild(document.createElement('style')); // filled by settingsPage.Previews.update
	// The new effect's rules are in place by then: the previews were drawn on the list's input event, which comes first
	GridCellsClickEffect.addEventListener('change', () => { QDTileLook.playClickEffect(TileHover); });
	const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)'); // e.g. Windows' "Show animations" off
	const showMotionHint = () => { ReducedMotionHint.hidden = !reducedMotion.matches; };
	showMotionHint();
	reducedMotion.addEventListener('change', showMotionHint);
	[TileNormal, TileHover].forEach(tile => {
		tile.title = QDCommon.text('settingsClickToPreview');
		tile.addEventListener('mousedown', e => { if(e.button == 0) QDTileLook.playClickEffect(tile, e.clientX, e.clientY); });
	});
	BtnApplyTilePicture.onclick = () => settingsPage.applyTilePicture(text => { TilePictureStatus.textContent = text; });
};
// "Apply to tiles": after asking, the tiles the user has now get pictures of the kind chosen under New tiles get (even
// before Apply: that only sets what new tiles get). Pictures the user chose or kept stay (TilePictures.applyToTiles).
// report(text, isBusy, isError) shows how it goes: under the button, or in the Themes tab's banner.
settingsPage.applyTilePicture = function(report){
	const kind = +GridNewTilePicture.value, label = GridNewTilePicture.selectedOptions[0].textContent;
	const question = { title: QDCommon.text('tilePictureApplyTitle'), message: QDCommon.text('tilePictureApplyMessage', label), okText: QDCommon.text('tilePictureApplyButton') };
	QDUI.dialog(question).then(ok => {
		if(!ok) return;
		BtnApplyTilePicture.disabled = true;
		report(QDCommon.text('tilePictureApplying'), true);
		QDClient.applyTilePicture(kind).then(count => {
			report(count ? QDCommon.text('tilePictureApplied', QDCommon.countText('countTiles', count)) : QDCommon.text('tilePictureNothing'));
		}, () => {
			report(QDCommon.text('tilePictureFailed'), false, true);
		}).finally(() => { BtnApplyTilePicture.disabled = false; });
	});
};

// Reads the settings and themes the dial uses now into the form
settingsPage.load = function(){
	QDClient.getSettings().then(settings => {
		settingsPage.settings = settings;
		QDThemes.complete(settingsPage.settings);
		settingsPage.Form.fill(settingsPage.settings);
		settingsPage.Previews.update();
		settingsPage.changes.start();
		return QDClient.getThemes();
	}).then(list => {
		settingsPage.Themes.list = list;
		settingsPage.Themes.render();
	});
};
// Settings applied here or in another window: shown unless there are edits not applied yet. While an Apply waits for
// its answer, they are shown once it comes (applyAnswered): loading them earlier would undo edits made meanwhile.
settingsPage.showChangedSettings = function(){
	if(!settingsPage.settings || settingsPage.Backup.isImporting) return; // An import loads the page again itself, with its report
	if(settingsPage.applying){
		settingsPage.settingsChangedMeanwhile = true;
		return;
	}
	if(settingsPage.changes.isDirty()) return;
	if(document.documentElement.lang != QDCommon.language()) location.reload(); // Another language: the page is built again in it, on the same section
	else settingsPage.load();
};
// Messages the background page sends to every page
settingsPage.listen = function(){
	const Commands = QDCommon.Commands;
	QDClient.listen({
		[Commands.settingsChanged]: settingsPage.showChangedSettings,
		[Commands.showSettingsSection]: request => { // the Settings tab was already open when the user asked for a section
			if(request.tab) settingsPage.showSection(request.tab);
		}
	});
};
// ?tab=page|grid|tiles|themes|backup
settingsPage.showSection = function(name){
	const btn = name && document.getElementById('Tab' + name.charAt(0).toUpperCase() + name.slice(1).toLowerCase() + 'Button');
	settingsPage.tabs.select(btn && btn.getAttribute('role') == 'tab' ? btn : 'TabPageButton');
};

settingsPage.download = function(data, name){
	const blob = new Blob([JSON.stringify(data, null, data.format == QDThemes.FILE_FORMAT ? '\t' : undefined)], { type: 'application/json' });
	const link = document.createElement('a');
	link.href = URL.createObjectURL(blob);
	link.download = name;
	document.body.appendChild(link);
	link.click();
	setTimeout(() => { URL.revokeObjectURL(link.href); link.remove(); }, DOWNLOAD_URL_LIFETIME);
};
settingsPage.readJsonFile = function(file){ // Resolves with the parsed object, or null when it isn't JSON
	return QDUI.readFile(file, true).then(text => {
		try { return JSON.parse(text); } catch(e) { return null; }
	});
};
// A banner's text, and buttons after it: actions [{ label, onclick }], optional
settingsPage.showStatus = function(element, text, isError, isBusy, actions){
	const message = document.createElement('span');
	message.textContent = text;
	element.replaceChildren(message);
	for(const action of actions || []){
		const control = document.createElement('button');
		control.type = 'button';
		control.className = 'qd-btn is-small';
		control.textContent = action.label;
		control.onclick = action.onclick;
		element.appendChild(control);
	}
	element.className = 'qd-banner' + (isError ? ' is-error' : '') + (isBusy ? ' is-busy' : '');
	element.hidden = false;
};
