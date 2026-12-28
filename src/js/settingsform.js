// The Settings page's form (loaded after settings.js): its fields, listed once in FIELDS, and the pictures, which have
// no field of their own; fill and read copy them to and from the settings. Form elements are reached by their id, as
// in settings.js.
settingsPage.Form = {};

// Form fields and the setting each one edits: { id: element id, path: settings path, kind, nullToggle: id of the
// "None" checkbox or the "Default" radio button (color? only), nullColor: colour shown while that one is on }
// Kinds: num, pct (0..1 shown as %), bool, color, color? (null = the checkbox), text, choice (a list's value;
// one the list doesn't have shows its first item)
settingsPage.Form.FIELDS = (function(){
	const field = (id, path, kind, nullToggle, nullColor) => ({ id, path, kind, nullToggle, nullColor });
	const fields = [
		field('Language', 'language', 'choice'),
		field('MenuShowAdd', 'menuShowAdd', 'bool'),
		field('ToolbarAction', 'toolbarAction', 'text'),
		field('BackgroundColor', 'backgroundColor', 'color'),
		field('BackgroundMode', 'backgroundMode', 'num'),
		field('AccentColor', 'accentColor', 'color?', 'AccentDefault', '#0061e0'),
		field('GridRoot', 'grid.root', 'text'),
		field('GridRows', 'grid.rows', 'num'),
		field('GridColumns', 'grid.columns', 'num'),
		field('GridRatioX', 'grid.ratioX', 'num'),
		field('GridRatioY', 'grid.ratioY', 'num'),
		field('GridMargins', 'grid.margin', 'num'),
		field('GridLinesShow', 'grid.lines.show', 'num'),
		field('GridLinesStyle', 'grid.lines.style', 'num'),
		field('GridLinesColor', 'grid.lines.color', 'color'),
		field('GridLinesWidth', 'grid.lines.width', 'num'),
		field('GridLinesOpacity', 'grid.lines.opacity', 'pct'),
		field('GridLinesFrame', 'grid.lines.frame', 'bool'),
		field('GridOpenBookmarksIn', 'grid.openBookmarkMethod', 'num'),
		field('GridOpenFoldersIn', 'grid.openFolderMethod', 'num'),
		field('GridBackNode', 'grid.backNode', 'bool'),
		field('GridBackMode', 'grid.backIconMode', 'num'),
		field('GridFolderMode', 'grid.folderIconMode', 'num'),
		field('GridCellsHoverEffect', 'grid.cells.hoverEffect', 'num'),
		field('GridCellsClickEffect', 'grid.cells.clickEffect', 'num'),
		field('GridCellsTitleFont', 'grid.cells.titleFont', 'text'),
		field('GridCellsTitleBold', 'grid.cells.titleBold', 'bool'),
		field('GridCellsTitlePosition', 'grid.cells.titlePosition', 'num'),
		field('GridCellsSnapshotDelay', 'grid.cells.snapshotDelay', 'num'),
		field('GridNewTilePicture', 'grid.newTilePicture', 'num')
	];
	// Tile and title styles come in pairs: GridCells<Name> / GridCells<Name>Hover
	[
		['Margins', 'margin', 'num'], ['Opacity', 'opacity', 'pct'], ['BorderSize', 'borderSize', 'num'], ['BorderRadius', 'borderRadius', 'num'],
		['BorderColor', 'borderColor', 'color'], ['BackgroundColor', 'backgroundColor', 'color?', 'BackgroundTransparent'],
		['BackgroundOpacity', 'backgroundOpacity', 'pct'], ['Blur', 'blur', 'num'], ['Shadow', 'shadow', 'num'],
		['Title', 'title', 'bool'], ['TitleHeight', 'titleHeight', 'num'], ['TitleFontSize', 'titleFontSize', 'num'],
		['TitleBorderSize', 'titleBorderSize', 'num'], ['TitleColor', 'titleColor', 'color'],
		['TitleBackgroundColor', 'titleBackgroundColor', 'color?', 'TitleBackgroundTransparent'], ['TitleBackgroundOpacity', 'titleBackgroundOpacity', 'pct']
	].forEach(entry => {
		['', 'Hover'].forEach(suffix => {
			fields.push(field('GridCells' + entry[0] + suffix, 'grid.cells.' + entry[1] + suffix, entry[2], entry[3] ? 'GridCells' + entry[3] + suffix : null, '#ffffff'));
		});
	});
	return fields;
})();
// The settings that hold pictures, which can be megabytes: they are copied or sent only when needed
settingsPage.Form.PICTURE_PATHS = Object.values(QDCommon.PICTURE_PATHS);
settingsPage.Form.PICTURE_KEYS = new Set(settingsPage.Form.PICTURE_PATHS.map(path => path.split('.').pop()));
// The settings without a form field of their own: the pictures and the theme's gradient. What the form shows of them,
// by settings path, is in shownPictures: set when the form is filled and when a picture is picked or cleared.
settingsPage.Form.PICTURES = settingsPage.Form.PICTURE_PATHS.concat('backgroundGradient');
settingsPage.Form.shownPictures = {};

// settings -> form
settingsPage.Form.fill = function(settings){
	settingsPage.Form.FIELDS.forEach(field => {
		const element = document.getElementById(field.id), value = QDCommon.getPath(settings, field.path);
		switch(field.kind){
			case 'bool': element.checked = !!value; break;
			case 'pct': element.value = Math.round((value == null ? 1 : value) * 100); break;
			case 'color?': document.getElementById(field.nullToggle).checked = (value == null); element.value = value || field.nullColor; break;
			case 'text':
				if(element.tagName == 'SELECT' && value && ![...element.options].some(option => option.value == value)){
					element.add(new Option(QDCommon.text('settingsCustomFont', value.split(',')[0].replace(/["']/g, '')), value)); // a font from an imported theme
				}
				element.value = value == null ? '' : value;
				break;
			case 'choice':
				element.value = value == null ? '' : value;
				if(element.selectedIndex < 0) element.selectedIndex = 0;
				break;
			default: element.value = value == null ? '' : value;
		}
	});
	AccentCustom.checked = !AccentDefault.checked; // the accent's Default | Custom are two radio buttons; FIELDS knows the first
	for(const path of settingsPage.Form.PICTURES) settingsPage.Form.shownPictures[path] = QDCommon.getPath(settings, path);
	settingsPage.Form.forget();
};
// form -> settings (written into `settings`, which is returned)
settingsPage.Form.read = function(settings){
	settingsPage.Form.FIELDS.forEach(field => {
		const element = document.getElementById(field.id);
		let value;
		switch(field.kind){
			case 'bool': value = element.checked; break;
			case 'num': value = settingsPage.Form.readNumber(element, QDCommon.getPath(settings, field.path)); break;
			case 'pct': value = element.value === '' || isNaN(+element.value) ? QDCommon.getPath(settings, field.path) : Math.min(100, Math.max(0, +element.value)) / 100; break;
			case 'color?': value = document.getElementById(field.nullToggle).checked ? null : element.value; break;
			default: value = element.value;
		}
		QDCommon.setPath(settings, field.path, value);
	});
	for(const path of settingsPage.Form.PICTURES) QDCommon.setPath(settings, path, settingsPage.Form.shownPictures[path]);
	return settings;
};
// What a number field holds, kept within the limits its element declares (min, max) and whole when it declares no
// step; `fallback` when it is empty or not a number. A list (<select>) declares none: its value is taken as it is.
settingsPage.Form.readNumber = function(element, fallback){
	if(element.value === '' || isNaN(+element.value)) return fallback;
	if(element.type != 'number') return +element.value;
	const limit = text => text === '' || isNaN(+text) ? undefined : +text;
	return QDCommon.withinLimits(+element.value, { min: limit(element.min), max: limit(element.max), step: limit(element.step) });
};
// The fields of number settings that are not part of a theme get their limits from QDCommon.NUMBER_LIMITS (a theme's
// fields declare theirs in the page)
settingsPage.Form.setNumberLimits = function(){
	for(const field of settingsPage.Form.FIELDS) Object.assign(document.getElementById(field.id), QDCommon.NUMBER_LIMITS[field.path]);
};

// A copy of settings without the pictures
settingsPage.Form.copyWithoutPictures = settings => JSON.parse(JSON.stringify(settings, (key, value) => settingsPage.Form.PICTURE_KEYS.has(key) ? undefined : value));
// What the form shows right now, as a new full settings object (the saved settings are not touched). The pictures are
// not copied: read puts them back from shownPictures anyway.
settingsPage.Form.toSettings = function(){
	return settingsPage.Form.read(settingsPage.Form.copyWithoutPictures(settingsPage.settings));
};
// The same, made once per edit: every edit has the previews, the theme cards and the count of changes read it. It is
// kept until the form changes again: an edit (its input event, which comes before its change event and before the
// page's own listeners hear of it), a fill, or a change made by script, which calls forget. Nothing may change the object
// it answers: toSettings makes one to change.
settingsPage.Form._current = null;
settingsPage.Form.current = function(){
	return settingsPage.Form._current || (settingsPage.Form._current = settingsPage.Form.toSettings());
};
settingsPage.Form.forget = function(){ settingsPage.Form._current = null; };
document.addEventListener('input', settingsPage.Form.forget, true); // before settings.js adds its listeners (settingsPage.init)
// The settings Apply sends: each picture that is still `applied` (as { path: value }) goes as QDCommon.KEPT_PICTURE,
// not again (the background page keeps the one in use)
settingsPage.Form.toSend = function(applied){
	const sent = settingsPage.Form.copyWithoutPictures(settingsPage.settings);
	for(const path of settingsPage.Form.PICTURE_PATHS){
		const value = QDCommon.getPath(settingsPage.settings, path);
		QDCommon.setPath(sent, path, value === applied[path] ? QDCommon.KEPT_PICTURE : value);
	}
	return sent;
};
// How many settings the form has changed (each field and each picture counts once): the footer says so while they
// are not applied, with the shortcut that applies them
settingsPage.Form.countChanges = function(){
	if(!settingsPage.settings) return 0;
	// null and an empty field are the same "nothing"; a colour reads the same in either case (#FFFFFF, #ffffff)
	const comparable = value => value == null || value === '' ? 'null' : JSON.stringify(value).toLowerCase();
	const form = settingsPage.Form.current(), differs = path => comparable(QDCommon.getPath(form, path)) != comparable(QDCommon.getPath(settingsPage.settings, path));
	const pictureDiffers = path => (QDCommon.getPath(form, path) || null) !== (QDCommon.getPath(settingsPage.settings, path) || null); // as they are: no copy of a long data URL
	return settingsPage.Form.FIELDS.filter(field => differs(field.path)).length + settingsPage.Form.PICTURES.filter(pictureDiffers).length;
};
settingsPage.Form.describeChanges = function(){
	const count = settingsPage.Form.countChanges();
	return count ? QDCommon.text('statusChangesNotApplied', QDCommon.countText('countChanges', count)) : QDCommon.text('statusUnsaved');
};
