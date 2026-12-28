// The Settings page's Themes tab (loaded after settings.js): the built-in and saved themes as cards to use, export or
// delete; saving, exporting and importing the theme the form shows. Form elements are reached by their id, as in settings.js.
settingsPage.Themes = { list: [], cards: [] };
// Tab Themes: the cards are drawn when the list arrives (settingsPage.load)
settingsPage.Themes.setup = function(){
	BtnThemeSave.onclick = settingsPage.Themes.saveCurrent;
	BtnThemeExport.onclick = settingsPage.Themes.exportCurrent;
	BtnThemeImport.onclick = function(){
		ThemeFile.value = null;
		ThemeFile.click();
	};
	ThemeFile.onchange = function(){
		if(ThemeFile.files[0]) settingsPage.readJsonFile(ThemeFile.files[0]).then(settingsPage.Themes.importFile);
	};
};
settingsPage.Themes.all = function(){ return QDThemeList.BUILTIN.concat(settingsPage.Themes.list); };
// What the user sees of a theme: a built-in one's name and description come from the language files
settingsPage.Themes.displayName = theme => theme.builtin ? QDCommon.text(theme.nameKey) : theme.name;
settingsPage.Themes.displayDescription = theme => theme.builtin ? QDCommon.text(theme.descriptionKey) : theme.description || '';
// A built-in theme's name, as stored (English) or as shown in this language
settingsPage.Themes.isBuiltinName = function(name){
	const lower = String(name).trim().toLowerCase();
	return QDThemes.isBuiltinName(name) || QDThemeList.BUILTIN.some(t => settingsPage.Themes.displayName(t).toLowerCase() == lower);
};
settingsPage.Themes.find = function(name){
	name = String(name).trim().toLowerCase();
	return settingsPage.Themes.list.find(t => t.name.toLowerCase() == name) || null;
};
// Saves the list in the background page and draws it; callback() once saved. Not saved: the cards stay, and the status says so.
settingsPage.Themes.store = function(list, callback){
	QDClient.setThemes(list).then(saved => {
		settingsPage.Themes.list = saved || [];
		settingsPage.Themes.render();
		if(callback) callback();
	}, () => { settingsPage.showStatus(ThemeStatus, QDCommon.text('statusNotSaved'), true); });
};
settingsPage.Themes.render = function(){
	ThemeList.replaceChildren();
	settingsPage.Themes.cards = settingsPage.Themes.all().map(theme => {
		function makeElement(tag, cls, text){ const e = document.createElement(tag); if(cls) e.className = cls; if(text) e.textContent = text; return e; }
		function button(text, title, onclick, cls){
			const control = makeElement('button', 'qd-btn is-small' + (cls ? ' ' + cls : ''), text);
			control.type = 'button';
			control.title = title;
			control.onclick = onclick;
			return control;
		}
		const card = makeElement('article', 'qd-theme');
		const preview = makeElement('div', 'qd-theme-preview');
		preview.style.backgroundColor = theme.style.backgroundColor;
		preview.style.backgroundImage = QDThemes.background(null, theme.style.backgroundGradient);
		// the sample page's header bar in the theme's accent (css/settings.css, .qd-tile-img)
		if(QDCommon.HEX_COLOR.test(theme.style.accentColor || '')) preview.style.setProperty('--qd-sample-accent', theme.style.accentColor);
		// Export and Delete are icons: their names are their tooltips and what a screen reader says
		function iconButton(label, title, icon, onclick){
			const control = makeElement('button', 'qd-icon-btn');
			control.type = 'button';
			control.title = title;
			control.setAttribute('aria-label', label);
			control.appendChild(settingsPage.Themes.icon(icon));
			control.onclick = onclick;
			return control;
		}
		const ratio = QDCommon.tileRatio(settingsPage.settings.grid);
		[false, true].forEach(hover => {
			const slot = makeElement('div', 'qd-tile-slot'), tile = makeElement('div', 'qd-tile');
			tile.appendChild(makeElement('div', 'qd-tile-img'));
			tile.appendChild(makeElement('div', 'qd-tile-title', QDCommon.text(hover ? 'tileStateHover' : 'themeSampleTileTitle')));
			slot.appendChild(tile);
			preview.appendChild(slot);
			QDTileLook.paintTile(tile, theme.style.grid.cells, hover, ratio, settingsPage.Previews.SAMPLE_TILE_WIDTH, settingsPage.Previews.SAMPLE_TILE_MAX_HEIGHT);
		});
		card.appendChild(preview);
		const body = makeElement('div', 'qd-theme-body');
		const name = makeElement('h3', 'qd-theme-name', settingsPage.Themes.displayName(theme));
		if(theme.builtin) name.appendChild(makeElement('span', 'qd-badge', QDCommon.text('themeBuiltIn')));
		body.appendChild(name);
		const description = makeElement('p', 'qd-theme-desc', settingsPage.Themes.displayDescription(theme));
		description.title = description.textContent; // the card shows three lines of it
		body.appendChild(description);
		const actions = makeElement('div', 'qd-theme-actions');
		const use = button(QDCommon.text('themeUse'), QDCommon.text('themeUseHint'), () => { settingsPage.Themes.use(theme); });
		const current = makeElement('span', 'qd-theme-in-use'); // in place of Use, on the theme the form shows
		current.append(settingsPage.Themes.icon(settingsPage.Themes.ICONS.check), QDCommon.text('themeInUse'));
		actions.append(use, current);
		actions.appendChild(iconButton(QDCommon.text('themeExport'), QDCommon.text('themeExportHint'), settingsPage.Themes.ICONS.download, () => {
			settingsPage.download(QDThemes.toFile({ name: theme.name, description: settingsPage.Themes.displayDescription(theme), style: theme.style }), QDThemes.fileName(theme.name));
		}));
		const remove = () => { settingsPage.Themes.remove(theme); };
		if(!theme.builtin) actions.appendChild(iconButton(QDCommon.text('themeDelete'), QDCommon.text('themeDeleteHint'), settingsPage.Themes.ICONS.trash, remove));
		body.appendChild(actions);
		card.appendChild(body);
		ThemeList.appendChild(card);
		return { theme: theme, card: card, current: current, use: use, styleText: QDThemes.serialize(theme.style) };
	});
	settingsPage.Themes.markCurrent(settingsPage.Form.current());
};
// Highlights the theme the form currently matches. It runs on every edit: each card keeps its style as text (styleText),
// so only the form's style is made into text here.
settingsPage.Themes.markCurrent = function(settings){
	const styleText = QDThemes.serialize(settings); // its style: serialize keeps only that
	settingsPage.Themes.cards.forEach(entry => {
		const isCurrent = entry.styleText === styleText;
		entry.card.classList.toggle('is-current', isCurrent);
		entry.current.hidden = !isCurrent;
		entry.use.hidden = entry.use.disabled = isCurrent;
	});
};
// The icons of the theme cards: the inside of a 16×16 stroked SVG
settingsPage.Themes.ICONS = Object.freeze({
	check: '<path d="M3 8.5 6.5 12 13 4.5"/>',
	download: '<path d="M8 2.5v8M4.5 7 8 10.5 11.5 7M3 13.5h10"/>',
	trash: '<path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5"/>'
});
settingsPage.Themes.icon = function(paths){ // built from our own markup above, never from data
	const svg = new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
		+ paths + '</svg>', 'image/svg+xml').documentElement;
	return document.importNode(svg, true);
};
settingsPage.Themes.use = function(theme){
	const s = QDThemes.apply(settingsPage.Form.toSettings(), theme.style);
	settingsPage.Form.fill(s);
	settingsPage.Previews.update();
	settingsPage.changes.mark();
	// A theme drawn for icons offers site icons for new tiles, unless they get icons already
	const offersIcons = theme.suggestsIcons && +GridNewTilePicture.value == QDCommon.TilePicture.page;
	const shown = QDCommon.text('themeShownHere', settingsPage.Themes.displayName(theme));
	settingsPage.showStatus(ThemeStatus, offersIcons ? shown + ' ' + QDCommon.text('themeSuitsIcons') : shown, false, false,
		offersIcons ? [{ label: QDCommon.text('themeUseSiteIcons'), onclick: settingsPage.Themes.useSiteIcons }] : null);
};
// The banner's "Use site icons for new tiles": sets New tiles get (applied with the theme), and offers Apply to tiles
settingsPage.Themes.useSiteIcons = function(){
	const report = (text, isBusy, isError) => settingsPage.showStatus(ThemeStatus, text, isError, isBusy);
	GridNewTilePicture.value = String(QDCommon.TilePicture.siteIcon);
	settingsPage.Form.forget(); // set by script: no input event
	settingsPage.changes.mark();
	settingsPage.showStatus(ThemeStatus, QDCommon.text('themeSiteIconsChosen'), false, false,
		[{ label: QDCommon.text('settingsApplyTilePicture'), onclick: () => settingsPage.applyTilePicture(report) }]);
};
// Asks for a name and description: resolves to { name, description } or null
settingsPage.Themes.ask = function(title, okText, forSaving){
	const styleText = QDThemes.serialize(settingsPage.Form.current());
	const match = settingsPage.Themes.all().find(t => QDThemes.serialize(t.style) === styleText);
	const own = match && !match.builtin ? match : null; // The user's own theme the form shows: its name and description are offered again
	return QDUI.dialog({
		title: title,
		message: QDCommon.text('themeDialogMessage'),
		fields: [
			{ name: 'name', label: QDCommon.text('themeName'), value: own ? own.name : QDCommon.text('themeNamePlaceholder'), placeholder: QDCommon.text('themeNamePlaceholder') },
			{ name: 'description', label: QDCommon.text('themeDescription'), value: own ? own.description : '', placeholder: QDCommon.text('themeDescriptionPlaceholder') }
		],
		okText: okText,
		validate: function(answer){
			if(!answer.name) return QDCommon.text('themeNameMissing');
			if(answer.name.length > QDThemes.NAME_MAX_LENGTH) return QDCommon.text('themeNameTooLong', QDThemes.NAME_MAX_LENGTH);
			if(forSaving && settingsPage.Themes.isBuiltinName(answer.name)) return QDCommon.text('themeNameBuiltIn', answer.name);
			return '';
		}
	});
};
// Adds a theme to the list; a theme with the same name is replaced after confirmation
settingsPage.Themes.add = function(theme, done){
	const existing = settingsPage.Themes.find(theme.name);
	const confirmed = !existing ? Promise.resolve(true)
		: QDUI.dialog({ title: QDCommon.text('themeReplaceTitle', existing.name), message: QDCommon.text('themeReplaceMessage'), okText: QDCommon.text('themeReplace'), danger: true });
	confirmed.then(ok => {
		if(!ok) return;
		settingsPage.Themes.store([theme].concat(settingsPage.Themes.list.filter(t => t !== existing)), done);
	});
};
settingsPage.Themes.saveCurrent = function(){
	settingsPage.Themes.ask(QDCommon.text('themeSaveTitle'), QDCommon.text('themeSave'), true).then(answer => {
		if(!answer) return;
		const theme = { name: answer.name, description: answer.description, style: QDThemes.extract(settingsPage.Form.current()) };
		settingsPage.Themes.add(theme, () => { settingsPage.showStatus(ThemeStatus, QDCommon.text('themeSaved', theme.name)); });
	});
};
settingsPage.Themes.exportCurrent = function(){
	settingsPage.Themes.ask(QDCommon.text('themeExportTitle'), QDCommon.text('themeExportButton'), false).then(answer => {
		if(!answer) return;
		const file = QDThemes.toFile({ name: answer.name, description: answer.description, style: QDThemes.extract(settingsPage.Form.current()) });
		settingsPage.download(file, QDThemes.fileName(answer.name));
	});
};
settingsPage.Themes.importFile = function(data){
	let theme;
	try { theme = QDThemes.fromFile(data); }
	catch(e){ settingsPage.showStatus(ThemeStatus, QDCommon.text(data ? e.message : 'themeFileInvalid'), true); return; }
	if(settingsPage.Themes.isBuiltinName(theme.name)) theme.name = QDCommon.text('themeImportedNameTaken', theme.name);
	settingsPage.Themes.add(theme, () => { settingsPage.showStatus(ThemeStatus, QDCommon.text('themeImported', theme.name)); });
};
settingsPage.Themes.remove = function(theme){
	const question = { title: QDCommon.text('themeDeleteTitle', theme.name), message: QDCommon.text('themeDeleteMessage'), okText: QDCommon.text('themeDelete'), danger: true };
	QDUI.dialog(question).then(ok => {
		if(ok) settingsPage.Themes.store(settingsPage.Themes.list.filter(t => t !== theme));
	});
};
