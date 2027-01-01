// The Settings page (html/settings.html, js/settings.js, settingsform.js, settingspreviews.js, settingsthemes.js,
// settingsbackup.js; its own tab since 0.5.0): sections, Apply / Discard / Ctrl+S, the background picture, and the
// buttons of the Backup and Themes sections.
// It is used as the user would: clicks, typing, files chosen (setInputFiles), dialogs answered (testPage.answer),
// downloads caught (testPage.download). The page is opened in the "dial" frame (testPage.loadSettings).
//
// Starts from: a fresh profile with the standard bookmarks (lib/fixtures.js), Classic look, no themes; rows stored
// beyond their limit, then a restart. The steps build on each other:
//   1. the form: rows brought within their limit at the start; rows end up at 3 and the toolbar button back at "settings"; the footer counts what isn't applied;
//      an edit reads the form and draws the previews once;
//      numbers beyond their limits, a save that fails, Ctrl+S while a save is under way (rows and columns end as they were);
//      another bookmarks folder asked about (Cancel, then "Other" applied, then the first folder again);
//      Tiles shows its tile or title rows and marks the Hover values that are the Normal ones; the page grows in a
//      wide window (then back to the frame's own width)
//   2. a background picture applied (as a smaller WebP), then cleared; a folder picture applied, rows applied (the
//      pictures sent as kept), then the folder picture reset (sent as it is); rows end at 3 again
//   3. Backup: export; wrong files refused; the export imported (with rows changed to 2, then in German), first
//      cancelled, then done; the export snippet copied
//   4. Themes: "Saved one" saved (and replaced), exports, "Classic (imported)" imported then deleted; "Saved one" deleted
//      while storage refuses it, which is said, and it stays
//   5. Grid: New tiles get starts at a screenshot; Apply to tiles asks first, and Cancel changes nothing; grid lines
//      turned on (dashed, half opacity, with the frame), drawn in the preview, applied, then set back to none
// Related: what the import itself does is in backup.js; Use / Apply of a theme is in themes.js.
'use strict';
const { BUILTIN_THEMES, freshProfile, changeSettings, pictures } = require('../lib/fixtures');

// A JSON file for setInputFiles
const jsonFile = (name, data) => ({ name, mimeType: 'application/json', buffer: Buffer.from(typeof data == 'string' ? data : JSON.stringify(data)) });
// A PNG data URL as a file for setInputFiles
const pngFile = (name, dataUrl) => ({ name, mimeType: 'image/png', buffer: Buffer.from(dataUrl.split(',')[1], 'base64') });
// The text of a status line (empty while hidden)
const statusText = (testPage, id) => testPage.inDial(elementId => { const line = document.getElementById(elementId); return line.hidden ? '' : line.textContent; }, id);
// The theme card names
const themeNames = testPage => testPage.inDial(() => [...document.querySelectorAll('.qd-theme .qd-theme-name')].map(heading => heading.firstChild.textContent));
// The card of a theme whose name starts with `name` (a regular expression)
const themeCard = (testPage, name) => testPage.dial().locator('.qd-theme', { has: testPage.dial().locator('.qd-theme-name', { hasText: new RegExp('^' + name) }) });
// The size of a picture in a settings value (url("data:...")), as [width, height]
const pictureSize = (testPage, cssValue) => testPage.inHost(value => new Promise(resolve => {
	const image = new Image();
	image.onload = () => resolve([image.naturalWidth, image.naturalHeight]);
	image.onerror = () => resolve(null);
	image.src = value.replace(/^url\("?|"?\)$/g, '');
}), cssValue);

// The click effect "Ripple" (QDThemes.ClickEffect), as the list's value
const RIPPLE = '3';
// How far the ripple may start from the pointer, as a part of the tile's size (a mouse event has whole pixels)
const RIPPLE_TOLERANCE = .02;
// Window widths (px) and how many times larger the page is in them (--qd-scale, css/settings.css): the same up to 1280,
// then growing with the window, up to 1.25; the width of the test's frame (index.html)
const WINDOW_SCALES = [[1280, 1], [1536, 1.2], [2560, 1.25]], FRAME_WIDTH = 1200;
// What new tiles get (QDCommon.TilePicture), as the list's values, and how many choices the list has
const TILE_PICTURE = { page: '0', siteIconOrPage: '2' }, TILE_PICTURE_CHOICES = 3;
// When grid lines show (QDThemes.GridLines) and the dashed style (QDThemes.LineStyle), as the lists' values; the line
// settings turned off while no lines show (style, colour, width, opacity, frame)
const GRID_LINES = { never: '0', always: '1' }, LINE_STYLE_DASHED = '1', GRID_LINE_FIELDS = 5;
// The most rows or columns the grid can have (QDCommon.NUMBER_LIMITS)
const GRID_SIDE_MAX = 50;
// Rows stored beyond that, as an earlier version could (no limit before 0.9.1)
const ROWS_BEYOND_LIMIT = 80;
// The command the background page sends an open Settings page to show a section (js/settings.js)
const SHOW_SETTINGS_TAB = 209;
// A background picture larger than the limit (2560 pixels wide), and what it is made into
const BIG_PICTURE = { width: 3200, height: 1600 }, BACKGROUND_LIMITED = [2560, 1280];
// The command that sends new settings to the background page (QDCommon.Commands.setSettings); the value Settings sends
// for a picture it did not change (QDCommon.KEPT_PICTURE); the built-in folder picture (QDCommon.FOLDER_ICON)
const SET_SETTINGS = 1, KEPT_PICTURE = '1', FOLDER_ICON = 'url(/img/folder.svg)';
// Records the pictures in the settings the page sends, from here on: [backgroundImage, grid.backIcon, grid.folderIcon]
// per message, a picture of the user's own as 'data:'. stopRecordingPictures ends it; lastSentPictures is the last message's.
const recordSentPictures = testPage => testPage.inHost(command => {
	window.qdSentPictures = [];
	window.qdPictureRecorder = message => {
		if (message.cmd !== command) return;
		const { backgroundImage, grid } = message.settings;
		window.qdSentPictures.push([backgroundImage, grid.backIcon, grid.folderIcon].map(value => /data:/.test(value || '') ? 'data:' : value));
	};
	mockState.listeners['rt.onMessage.bg'].push(window.qdPictureRecorder);
}, SET_SETTINGS);
const stopRecordingPictures = testPage => testPage.inHost(() => {
	mockState.listeners['rt.onMessage.bg'] = mockState.listeners['rt.onMessage.bg'].filter(listener => listener !== window.qdPictureRecorder);
});
const lastSentPictures = testPage => testPage.inHost(() => window.qdSentPictures[window.qdSentPictures.length - 1] || null);
// What one edit costs the page: [times the form is read (app.Form.read), times the previews are drawn (each drawing marks
// the theme cards: app.Themes.markCurrent), whole styles gone through (QDThemes.extract, equal, serialize: each normalizes one)]
const countFormWork = async (testPage, edit) => {
	await testPage.inDial(() => {
		const counts = window.qdFormWork = [0, 0, 0], originals = window.qdFormWorkOriginals = [];
		const spy = (owner, name, slot) => {
			const original = owner[name];
			if (!original) return; // QDThemes.serialize: not in older versions
			originals.push([owner, name, original]);
			owner[name] = function (...args) { counts[slot]++; return original.apply(this, args); };
		};
		spy(settingsPage.Form, 'read', 0);
		spy(settingsPage.Themes, 'markCurrent', 1);
		for (const name of ['extract', 'equal', 'serialize']) spy(window.QDThemes, name, 2);
	});
	await edit();
	return testPage.inDial(() => {
		for (const [owner, name, original] of window.qdFormWorkOriginals) owner[name] = original;
		return window.qdFormWork;
	});
};
// Waits until the page has its answer to the last Apply (the answer comes once the settings are stored, after the dial
// already uses them). An Apply clicked before then waits for it, so steps that check what each Apply sent wait first.
const applyFinished = testPage => testPage.waitFor('the page\'s Apply to finish', () => !frameWindow('dial').settingsPage.applying);
// Holds the background page's saves until releaseSaves: each waits in backgroundPage().qdHeldSaves, then is done
const holdSaves = testPage => testPage.inHost(() => {
	const page = backgroundPage(), storage = page.browser.storage.local;
	page.qdHeldSaves = [];
	page.qdWorkingSet = storage.set;
	storage.set = items => new Promise(resolve => { page.qdHeldSaves.push(() => resolve(page.qdWorkingSet.call(storage, items))); });
});
const releaseSaves = testPage => testPage.inHost(() => {
	const page = backgroundPage();
	page.browser.storage.local.set = page.qdWorkingSet;
	for (const save of page.qdHeldSaves.splice(0)) save();
});

module.exports = {
	title: 'Settings: sections, Apply / Discard / Ctrl+S, backup and theme buttons',
	async run(testPage) {
		await freshProfile(testPage);
		// Rows stored beyond their limit, as before 0.9.1, then a restart
		await testPage.inHost(rows => { mockState.storage.settings.grid.rows = rows; }, ROWS_BEYOND_LIMIT);
		await testPage.loadBg();

		// ----- sections and the form -----
		await testPage.loadSettings('grid');
		const form = () => testPage.inDial(() => ({ title: PanelTitle.textContent, intro: PanelIntro.textContent, grid: !TabGrid.hidden, rows: GridRows.value, columns: GridColumns.value,
			toolbar: ToolbarAction.value, apply: BtnApply.disabled, discard: BtnDiscard.disabled, status: Status.textContent, preview: GridPreviewCaption.textContent, url: location.search }));
		const opened = await form();
		testPage.check('?tab= opens that section, with nothing to apply', opened.title === 'Grid' && opened.intro.startsWith('How many tiles') && opened.grid && opened.toolbar === 'settings'
			&& opened.apply && opened.discard, opened);
		await testPage.dial().locator('#GridColumns').fill(String(+opened.columns + 1));
		const oneEdit = { form: await form(), stored: await testPage.inHost(() => mockState.storage.settings.grid.rows) };
		testPage.check('rows stored beyond their limit were brought within it at the start, so one edit counts as one change',
			opened.rows === String(GRID_SIDE_MAX) && oneEdit.stored === GRID_SIDE_MAX && oneEdit.form.status.startsWith('Not applied yet: 1 change ·'), { opened, oneEdit });
		await testPage.dial().locator('#BtnDiscard').click();
		const rowsInUse = opened.rows;
		await testPage.dial().locator('#GridRows').fill('9');
		const edited = await form();
		testPage.check('an edit enables Apply and Discard', !edited.apply && !edited.discard && edited.rows === '9', edited);
		testPage.check('the footer counts the changes not applied and names the shortcut; the grid preview follows',
			edited.status === 'Not applied yet: 1 change · Ctrl+S applies' && edited.preview === (9 * edited.columns) + ' tiles on a page', edited);
		await testPage.dial().locator('#BtnDiscard').click();
		const discarded = await form();
		testPage.check('Discard brings back what the dial uses', discarded.rows === rowsInUse && discarded.apply && discarded.discard
			&& String(await testPage.inHost(() => backgroundPage().app.settings.grid.rows)) === rowsInUse, discarded);
		const typedWork = await countFormWork(testPage, () => testPage.dial().locator('#GridRows').fill('8'));
		const pickedWork = await countFormWork(testPage, () => testPage.dial().locator('#GridLinesShow').selectOption(GRID_LINES.always));
		const afterEdits = await form();
		const followed = afterEdits.status === 'Not applied yet: 2 changes · Ctrl+S applies' && afterEdits.preview === (8 * afterEdits.columns) + ' tiles on a page';
		testPage.check('an edit reads the form once and draws the previews once, a pick from a list too (input, then change); the theme cards are'
			+ ' compared with the form\'s style alone, not every theme\'s again; the footer and the preview still follow',
			testPage.same(typedWork, [1, 1, 1]) && testPage.same(pickedWork, [1, 1, 1]) && followed, { typedWork, pickedWork, afterEdits });
		await testPage.dial().locator('#BtnDiscard').click();
		await testPage.dial().locator('#GridRows').fill('6');
		await testPage.dial().locator('#GridRows').press('Control+s');
		await testPage.waitFor('Ctrl+S to apply', () => backgroundPage().app.settings.grid.rows === 6 && frameWindow('dial').BtnApply.disabled);
		testPage.check('Ctrl+S applies: once the settings are stored, nothing is left to apply', (await testPage.inHost(() => mockState.storage.settings.grid.rows)) === 6 && (await form()).apply);
		await changeSettings(testPage, { grid: { rows: 3 }, toolbarAction: 'current' });
		await testPage.waitFor('the open Settings page to follow', () => frameWindow('dial').GridRows.value === '3');
		const appliedElsewhere = await form();
		testPage.check('settings applied elsewhere show up while nothing is pending', appliedElsewhere.rows === '3' && appliedElsewhere.toolbar === 'current', appliedElsewhere);

		// ----- a number beyond its field's limits is brought within them; a save that fails is said, and Apply tries again -----
		const applied = what => testPage.waitFor(what, () => frameWindow('dial').BtnApply.disabled && /applied to the dial/.test(frameWindow('dial').Status.textContent));
		await testPage.dial().locator('#GridRows').fill('0');
		await testPage.dial().locator('#GridColumns').fill('999.4');
		await testPage.dial().locator('#BtnApply').click();
		await applied('the numbers to be applied');
		const limited = { form: await form(), stored: await testPage.inHost(() => { const grid = backgroundPage().app.settings.grid; return [grid.rows, grid.columns]; }) };
		testPage.check('Apply brings a number within its field\'s limits (rows and columns: 1 to 50, whole), and the form shows what is stored',
			testPage.same(limited.stored, [1, GRID_SIDE_MAX]) && limited.form.rows === '1' && limited.form.columns === String(GRID_SIDE_MAX), limited);
		await testPage.inHost(() => {
			const page = backgroundPage();
			page.qdWorking = { set: page.browser.storage.local.set, error: page.console.error };
			page.browser.storage.local.set = () => Promise.reject(new Error('disk full'));
			page.console.error = () => {}; // the failure is logged there
		});
		await testPage.dial().locator('#GridRows').fill('5');
		await testPage.dial().locator('#BtnApply').click();
		await testPage.waitFor('the failed save to be said', () => /could not be saved/.test(frameWindow('dial').Status.textContent));
		const notSaved = { form: await form(), inUse: await testPage.inHost(() => backgroundPage().app.settings.grid.rows) };
		testPage.check('a save that fails is said in the footer (not "applied"); the dial uses the settings all the same, and Apply stays ready',
			!notSaved.form.apply && notSaved.form.rows === '5' && notSaved.inUse === 5, notSaved);
		await testPage.inHost(() => { const page = backgroundPage(); page.browser.storage.local.set = page.qdWorking.set; page.console.error = page.qdWorking.error; });
		await testPage.dial().locator('#BtnApply').click();
		await applied('the settings to be saved');
		testPage.check('Apply again saves them', (await testPage.inHost(() => mockState.storage.settings.grid.rows)) === 5);

		// ----- Ctrl+S while the previous Apply waits for its save: applied once that save is answered -----
		await holdSaves(testPage);
		await testPage.dial().locator('#GridRows').fill('4');
		await testPage.dial().locator('#BtnApply').click();
		await testPage.waitFor('the first Apply to reach the dial', () => backgroundPage().app.settings.grid.rows === 4 && backgroundPage().qdHeldSaves.length > 0);
		await testPage.dial().locator('#GridRows').fill('7');
		await testPage.dial().locator('#GridRows').press('Control+s');
		const whileSaving = { form: await form(), stored: await testPage.inHost(() => mockState.storage.settings.grid.rows) };
		testPage.check('an edit made while the save is under way stays in the form', whileSaving.form.rows === '7' && whileSaving.stored === 5, whileSaving);
		await releaseSaves(testPage);
		await testPage.waitFor('the second Apply to be stored', () => mockState.storage.settings.grid.rows === 7 && !frameWindow('dial').settingsPage.applying);
		await applied('the second Apply to be answered');
		const appliedAfter = { form: await form(), inUse: await testPage.inHost(() => backgroundPage().app.settings.grid.rows) };
		testPage.check('...and Ctrl+S pressed meanwhile applies it as soon as the first save is answered', appliedAfter.form.rows === '7' && appliedAfter.inUse === 7, appliedAfter);
		await changeSettings(testPage, { grid: { rows: 3, columns: +appliedElsewhere.columns } });
		await testPage.waitFor('the open Settings page to follow', () => frameWindow('dial').GridRows.value === '3');

		// ----- another bookmarks folder: Apply asks first (the tiles shown now lose their pictures); Cancel applies nothing -----
		const rootInUse = () => testPage.inHost(() => backgroundPage().app.settings.grid.root);
		const firstRoot = await rootInUse();
		await testPage.dial().locator('#GridRoot').fill('Other');
		await testPage.dial().locator('#GridRows').fill('4');
		await testPage.dial().locator('#BtnApply').click();
		const rootQuestion = await testPage.inDial(() => document.querySelector('.qd-overlay:not(.is-closing) > .qd-dialog .qd-dialog-message').textContent);
		const rootCancelled = await testPage.answer({ ok: false });
		const rootKept = { root: await rootInUse(), rows: await testPage.inHost(() => backgroundPage().app.settings.grid.rows), form: await form(),
			field: await testPage.inDial(() => GridRoot.value) };
		testPage.check('Apply with another bookmarks folder asks first, naming both folders; Cancel applies nothing and leaves the form as it was',
			rootCancelled.title === 'Show another bookmarks folder?' && rootQuestion.includes('"Other"') && rootQuestion.includes('"' + firstRoot + '"')
			&& rootKept.root === firstRoot && rootKept.rows === 3 && rootKept.field === 'Other' && rootKept.form.rows === '4' && !rootKept.form.apply,
			{ rootCancelled, rootQuestion, rootKept });
		await testPage.dial().locator('#GridRows').press('Control+s');
		await testPage.answer();
		await applied('the other folder to be applied');
		const otherApplied = { root: await rootInUse(), rows: await testPage.inHost(() => backgroundPage().app.settings.grid.rows) };
		testPage.check('...and once confirmed (here after Ctrl+S), the folder and the other edits are applied', otherApplied.root === 'Other' && otherApplied.rows === 4, otherApplied);
		await testPage.dial().locator('#GridRoot').fill(firstRoot);
		await testPage.dial().locator('#BtnApply').click();
		await testPage.answer();
		await applied('the first folder to be applied again');
		await testPage.dial().locator('#GridRows').fill('3');
		await testPage.dial().locator('#BtnApply').click();
		await applied('the rows to be applied');
		const noQuestion = await testPage.inDial(() => !document.querySelector('.qd-overlay:not(.is-closing) > .qd-dialog'));
		testPage.check('an Apply that keeps the folder asks nothing', noQuestion && (await rootInUse()) === firstRoot);

		await testPage.dial().locator('#TabTilesButton').click();
		await testPage.inHost(command => fireEvent('rt.onMessage.dial', { cmd: command, tab: 'themes' }, {}, () => {}), SHOW_SETTINGS_TAB);
		const switched = await testPage.inDial(() => ({ themes: !TabThemes.hidden, title: PanelTitle.textContent, url: location.search }));
		testPage.check('an open Settings page switches to the section asked for', switched.themes && switched.title === 'Themes' && switched.url === '?tab=themes', switched);
		await changeSettings(testPage, { toolbarAction: 'settings' });

		// ----- Tiles: Tile | Title, at the top of the style table, show their rows and say what that part of a tile is;
		// a Hover value that is the Normal one is marked -----
		await testPage.loadSettings('tiles');
		const tileRows = () => testPage.inDial(() => ({ tile: !TileRows.hidden, title: !TitleRows.hidden,
			inTable: TilesPartTile.closest('.qd-card') === TileRows.closest('.qd-card'), hint: TilesPartHint.textContent,
			pressed: [TilesPartTile, TilesPartTitle].map(button => button.getAttribute('aria-pressed')),
			marginSame: GridCellsMarginsHover.closest('.qd-number').classList.contains('is-same') }));
		const tileRowsShown = await tileRows();
		testPage.check('Tiles opens on the tile rows, the switch above them with a hint; a Hover spacing equal to Normal is marked the same',
			tileRowsShown.tile && !tileRowsShown.title && tileRowsShown.inTable && tileRowsShown.hint !== ''
			&& testPage.same(tileRowsShown.pressed, ['true', 'false']) && tileRowsShown.marginSame, tileRowsShown);
		await testPage.dial().locator('#GridCellsMarginsHover').fill('9');
		await testPage.dial().locator('#TilesPartTitle').click();
		const titleRowsShown = await tileRows();
		testPage.check('Title shows the title rows and their own hint; a Hover value changed is no longer marked', !titleRowsShown.tile && titleRowsShown.title
			&& titleRowsShown.hint !== '' && titleRowsShown.hint !== tileRowsShown.hint
			&& testPage.same(titleRowsShown.pressed, ['false', 'true']) && !titleRowsShown.marginSame, titleRowsShown);
		await testPage.dial().locator('#BtnDiscard').click();

		// ----- Windows' contrast themes (forced colours): what is chosen still looks chosen, and a focused field shows it -----
		await testPage.page.emulateMedia({ forcedColors: 'active' });
		const forcedLook = await testPage.inDial(() => {
			const noFades = document.head.appendChild(document.createElement('style'));
			noFades.textContent = '* { transition: none !important; }';
			const background = element => getComputedStyle(element).backgroundColor;
			const switchBox = document.querySelector('.qd-switch'), wasChecked = switchBox.checked;
			switchBox.checked = false;
			const switchOff = background(switchBox);
			switchBox.checked = true;
			const switchOn = background(switchBox);
			switchBox.checked = wasChecked;
			const field = [...document.querySelectorAll('input[type=number]')].find(numberField => numberField.offsetParent); // one shown now
			field.focus();
			const fieldOutline = document.activeElement === field && getComputedStyle(field).outlineStyle;
			field.blur();
			noFades.remove();
			return { section: background(TabTilesButton) !== background(TabGridButton), segment: background(TilesPartTile) !== background(TilesPartTitle),
				switch: switchOn !== switchOff, fieldOutline };
		});
		await testPage.page.emulateMedia({ forcedColors: 'none' });
		testPage.check('in a contrast theme the selected section, the chosen segment and a switch that is on stand out; a focused field has an outline',
			testPage.same(forcedLook, { section: true, segment: true, switch: true, fieldOutline: 'solid' }), forcedLook);

		// ----- the sample tiles' captions in sentence case, as every heading; the page's header laid out right to left too -----
		const pageLook = await testPage.inDial(() => {
			const caption = getComputedStyle(document.querySelector('.qd-tile-caption')).textTransform;
			const header = document.querySelector('.qd-settings > .qd-header'), padding = () => getComputedStyle(header).paddingLeft + ' ' + getComputedStyle(header).paddingRight;
			const leftToRight = padding();
			document.documentElement.dir = 'rtl';
			const rightToLeft = padding();
			document.documentElement.dir = 'ltr';
			return { caption, leftToRight, rightToLeft };
		});
		testPage.check('the sample tiles\' captions keep their case; the header\'s wider padding is at the start in both directions',
			testPage.same(pageLook, { caption: 'none', leftToRight: '20px 16px', rightToLeft: '16px 20px' }), pageLook);

		// ----- the click effect: picked from the list, it plays on the sample tile and is applied like the rest -----
		await testPage.dial().locator('#GridCellsClickEffect').selectOption(RIPPLE);
		const picked = await testPage.inDial(() => ({ playing: TileHover.classList.contains('is-clicked'), css: settingsPage.Previews.clickEffectStyle.textContent, apply: BtnApply.disabled }));
		testPage.check('a click effect picked plays on the Hover sample, with its rules', picked.playing && picked.css.includes('qd-click-ripple') && !picked.apply, picked);
		await testPage.waitFor('the effect to end', () => !frameWindow('dial').TileHover.classList.contains('is-clicked'));
		await testPage.dial().locator('#TileNormal').click();
		testPage.check('clicking a sample tile plays it again', await testPage.inDial(() => TileNormal.classList.contains('is-clicked')));

		// ----- the page in a wide window: enlarged -----
		const resizeWindow = async width => {
			await testPage.inHost(frameWidth => { document.getElementById('dial').style.width = frameWidth + 'px'; }, width);
			await testPage.waitFor('the window to be resized', frameWidth => frameWindow('dial').innerWidth === frameWidth, width);
			return testPage.inDial(() => {
				const footer = document.querySelector('.qd-footer').getBoundingClientRect();
				return { scale: Math.round(document.body.currentCSSZoom * 100) / 100, fills: Math.abs(footer.right - innerWidth) <= 1 && Math.abs(footer.bottom - innerHeight) <= 1 };
			});
		};
		for (const [width, scale] of WINDOW_SCALES) {
			const resized = await resizeWindow(width);
			testPage.check(`a window ${width} px wide shows the page at ${scale} times its size, filling the window`, testPage.same(resized, { scale, fills: true }), resized);
		}
		const ripple = await testPage.inDial(() => {
			const box = TileNormal.getBoundingClientRect(), style = TileNormal.style;
			TileNormal.dispatchEvent(new MouseEvent('mousedown', { button: 0, clientX: box.left + box.width / 4, clientY: box.top + box.height / 2 }));
			return [parseFloat(style.getPropertyValue('--qd-click-x')) / TileNormal.offsetWidth, parseFloat(style.getPropertyValue('--qd-click-y')) / TileNormal.offsetHeight];
		});
		testPage.check('there the ripple starts under the pointer too', Math.abs(ripple[0] - .25) < RIPPLE_TOLERANCE && Math.abs(ripple[1] - .5) < RIPPLE_TOLERANCE, ripple);
		await resizeWindow(FRAME_WIDTH);
		await testPage.dial().locator('#GridCellsClickEffect').press('Control+s');
		await testPage.waitFor('Ctrl+S to apply', effect => backgroundPage().app.settings.grid.cells.clickEffect === effect, +RIPPLE);
		testPage.check('the click effect is applied to the dial settings', true);
		await changeSettings(testPage, { grid: { cells: { clickEffect: 0 } } });

		// ----- the background picture: from a file (made WebP and smaller), then cleared; a folder picture -----
		await testPage.loadSettings('page');
		const bigPicture = await testPage.inHost(({ width, height }) => {
			const canvas = document.createElement('canvas');
			canvas.width = width; canvas.height = height;
			const context = canvas.getContext('2d'), gradient = context.createLinearGradient(0, 0, width, height);
			gradient.addColorStop(0, '#246'); gradient.addColorStop(1, '#c84');
			context.fillStyle = gradient; context.fillRect(0, 0, width, height);
			return canvas.toDataURL('image/png');
		}, BIG_PICTURE);
		await testPage.dial().locator('#BackgroundImageFile').setInputFiles(pngFile('bg.png', bigPicture));
		await testPage.waitFor('the picture to be read', () => !frameWindow('dial').BtnApply.disabled);
		await testPage.dial().locator('#BtnApply').click();
		await testPage.waitFor('the picture to be applied', () => /^url\("?data:/.test(backgroundPage().app.settings.backgroundImage || ''));
		const backgroundPicture = await testPage.inHost(() => backgroundPage().app.settings.backgroundImage);
		const backgroundSize = await pictureSize(testPage, backgroundPicture);
		testPage.check('a background picture from a file is stored as WebP, at most 2560 pixels wide', backgroundPicture.startsWith('url("data:image/webp')
			&& testPage.same(backgroundSize, BACKGROUND_LIMITED), [backgroundPicture.slice(0, 30), backgroundSize]);
		await applyFinished(testPage);
		await testPage.dial().locator('#BackgroundImageClear').click();
		await testPage.dial().locator('#BtnApply').click();
		await testPage.waitFor('the picture to be cleared', () => backgroundPage().app.settings.backgroundImage === null);
		testPage.check('Clear removes the background picture', true);
		await testPage.loadSettings('grid');
		const [png] = await pictures(testPage, 1);
		await testPage.dial().locator('#GridFolderImageFile').setInputFiles(pngFile('folder.png', png));
		await testPage.waitFor('the picture to be read', () => !frameWindow('dial').BtnApply.disabled);
		await testPage.dial().locator('#BtnApply').click();
		await testPage.waitFor('the picture to be applied', () => /^url\("?data:/.test(backgroundPage().app.settings.grid.folderIcon || ''));
		const folderPicture = await testPage.inHost(() => backgroundPage().app.settings.grid.folderIcon);
		const folderPictureSize = await pictureSize(testPage, folderPicture);
		testPage.check('a folder picture from a file is stored as WebP', folderPicture.startsWith('url("data:image/webp') && testPage.same(folderPictureSize, [320, 240]), [folderPicture.slice(0, 30), folderPictureSize]);
		await recordSentPictures(testPage);
		await applyFinished(testPage);
		await testPage.dial().locator('#GridRows').fill('4');
		await testPage.dial().locator('#BtnApply').click();
		await testPage.waitFor('the rows to be applied', () => mockState.storage.settings.grid.rows === 4 && frameWindow('dial').BtnApply.disabled);
		const keptPictures = { sent: await lastSentPictures(testPage), folderInUse: await testPage.inHost(() => backgroundPage().app.settings.grid.folderIcon) };
		testPage.check('Apply sends the pictures it didn\'t change as kept, not again, and the dial keeps them',
			testPage.same(keptPictures.sent, [KEPT_PICTURE, KEPT_PICTURE, KEPT_PICTURE]) && keptPictures.folderInUse === folderPicture, { ...keptPictures, folderInUse: keptPictures.folderInUse.slice(0, 30) });
		await applyFinished(testPage);
		await testPage.dial().locator('#GridFolderImageReset').click();
		await testPage.dial().locator('#BtnApply').click();
		await testPage.waitFor('the built-in folder picture', folderIcon => backgroundPage().app.settings.grid.folderIcon === folderIcon, FOLDER_ICON);
		const changedPicture = await lastSentPictures(testPage);
		testPage.check('...and a picture it changed as it is now', testPage.same(changedPicture, [KEPT_PICTURE, KEPT_PICTURE, FOLDER_ICON]), changedPicture);
		await stopRecordingPictures(testPage);
		await changeSettings(testPage, { grid: { rows: 3 } });
		await testPage.waitFor('the open Settings page to follow', () => frameWindow('dial').GridRows.value === '3');

		// ----- Backup -----
		await testPage.loadSettings('backup');
		const backupSection = await testPage.inDial(() => ({ shown: !TabBackup.hidden, selected: TabBackupButton.getAttribute('aria-selected'),
			importButton: !!document.getElementById('BtnImport'), copyButton: !!document.getElementById('BtnCopySnippet') }));
		testPage.check('?tab=backup opens the Backup section with its buttons', backupSection.shown && backupSection.selected === 'true' && backupSection.importButton && backupSection.copyButton, backupSection);
		const exportFile = await testPage.download(() => testPage.dial().locator('#BtnExport').click());
		const backup = JSON.parse(exportFile.text);
		testPage.check('Export downloads a dated backup file', /^quickdial-ng-backup-\d{4}-\d\d-\d\d\.json$/.test(exportFile.name) && backup.format === 'quickdial-ng'
			&& backup.node.children.length === 7, [exportFile.name, backup.format]);
		await testPage.dial().locator('#ImportFile').setInputFiles(jsonFile('x.json', '{"not": "a backup"}'));
		await testPage.waitFor('the import message', () => !frameWindow('dial').ImportStatus.hidden);
		const wrongFileStatus = await statusText(testPage, 'ImportStatus');
		testPage.check('importing another file says what is wrong', /not a Quick Dial export/.test(wrongFileStatus), wrongFileStatus);
		await testPage.dial().locator('#ImportFile').setInputFiles(jsonFile('t.json', { format: 'quickdial-ng-theme', version: 1, name: 'T', style: {} }));
		await testPage.waitFor('the import message', () => /theme/.test(frameWindow('dial').ImportStatus.textContent));
		const themeFileStatus = await statusText(testPage, 'ImportStatus');
		testPage.check('importing a theme file here points to the Themes tab', /Themes tab/.test(themeFileStatus), themeFileStatus);
		backup.settings.grid.rows = 2;
		await testPage.dial().locator('#ImportFile').setInputFiles(jsonFile('b.json', backup));
		const importDialog = await testPage.answer({ ok: false });
		await testPage.idle();
		testPage.check('the import asks first; Cancel imports nothing', /Import this Quick Dial NG backup/.test(importDialog.title)
			&& (await testPage.inHost(() => backgroundPage().app.settings.grid.rows)) === 3, importDialog.title);
		await testPage.dial().locator('#ImportFile').setInputFiles(jsonFile('b.json', backup));
		await testPage.answer();
		await testPage.waitFor('Settings to reload after the import', () => { const settingsWindow = frameWindow('dial'); return settingsWindow.settingsPage && settingsWindow.settingsPage.settings && /^Imported/.test(settingsWindow.ImportStatus.textContent); });
		await testPage.idle();
		const importedStatus = await statusText(testPage, 'ImportStatus');
		testPage.check('the import replaces the settings and reports what it did', (await testPage.inHost(() => backgroundPage().app.settings.grid.rows)) === 2
			&& /^Imported 7 tiles in 2 folders/.test(importedStatus), importedStatus);
		backup.settings.language = 'de';
		await testPage.dial().locator('#ImportFile').setInputFiles(jsonFile('b.json', backup));
		await testPage.answer();
		const settingsIn = language => testPage.waitFor('Settings in the language ' + language, tag => { // the page may be between two documents while it reloads
			const settingsWindow = frameWindow('dial'), html = settingsWindow.document.documentElement;
			return !!html && html.lang === tag && !!settingsWindow.settingsPage && !!settingsWindow.settingsPage.settings;
		}, language);
		await settingsIn('de');
		await testPage.idle();
		const germanStatus = await statusText(testPage, 'ImportStatus');
		testPage.check('a backup in another language is reported too, in that language', /^Importiert: 7 Kacheln/.test(germanStatus), germanStatus);
		await testPage.inHost(() => { const { app } = backgroundPage(); app.settings.language = ''; return app.settingsReplaced(); });
		await settingsIn('en');
		await testPage.inHost(() => {
			const { Backup } = backgroundPage().app, exportBackup = Backup.export;
			Backup.export = () => { Backup.export = exportBackup; return Promise.reject(new Error('the disk is full')); };
		});
		await testPage.dial().locator('#BtnExport').click();
		await testPage.waitFor('the export to fail', () => !frameWindow('dial').ImportStatus.hidden && /disk/.test(frameWindow('dial').ImportStatus.textContent));
		const failedExport = await statusText(testPage, 'ImportStatus');
		testPage.check('an export that fails says why', failedExport === 'Export failed: the disk is full', failedExport);
		await testPage.context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: testPage.base.slice(0, -1) });
		await testPage.loadSettings('backup');
		await testPage.dial().locator('#BtnCopySnippet').click();
		await testPage.waitFor('the snippet to be copied', () => /Copied/.test(frameWindow('dial').BtnCopySnippet.textContent));
		const clipboardText = await testPage.inDial(() => navigator.clipboard.readText());
		testPage.check('Copy export snippet puts the snippet on the clipboard', clipboardText === (await testPage.inDial(() => settingsPage.Backup.exportSnippet)), clipboardText.slice(0, 40));

		// ----- Themes -----
		const themeSaved = (what, name) => testPage.waitFor(what, themeName => (backgroundPage().app.Themes.list || []).some(theme => theme.name === themeName), name);
		await testPage.loadSettings('themes');
		await testPage.dial().locator('#BtnThemeSave').click();
		const builtInName = await testPage.answer({ values: ['Anori'] });
		testPage.check('a theme can\'t be saved under a built-in name', /built-in theme/.test(builtInName.error), builtInName);
		await testPage.answer({ ok: false });
		await testPage.dial().locator('#BtnThemeSave').click();
		await testPage.answer({ values: ['Saved one', 'my look'] });
		await themeSaved('the theme to be saved', 'Saved one');
		const namesAfterSave = await themeNames(testPage);
		testPage.check('Save current as theme adds it, in use', testPage.same(namesAfterSave, [...BUILTIN_THEMES, 'Saved one']) && /Saved "Saved one"/.test(await statusText(testPage, 'ThemeStatus')), namesAfterSave);
		await testPage.dial().locator('#BtnThemeSave').click();
		const sameNameDialog = await testPage.answer({ values: ['Saved one'] }); // the form matches Classic, so the name field starts at "My theme"
		const replaceDialog = await testPage.answer();
		testPage.check('saving under an existing name asks before replacing it', sameNameDialog.error === null && /Replace "Saved one"/.test(replaceDialog.title)
			&& (await testPage.inHost(() => backgroundPage().app.Themes.list.length)) === 1, replaceDialog);
		const currentThemeFile = await testPage.download(async () => { await testPage.dial().locator('#BtnThemeExport').click(); await testPage.answer({ values: ['Shared look'] }); });
		const currentTheme = JSON.parse(currentThemeFile.text);
		testPage.check('Export current as theme downloads a theme file', currentThemeFile.name === 'quickdial-ng-theme-shared-look.json' && currentTheme.format === 'quickdial-ng-theme'
			&& currentTheme.name === 'Shared look', [currentThemeFile.name, currentTheme.name]);
		const anoriFile = await testPage.download(() => themeCard(testPage, 'Anori').locator('button[aria-label="Export…"]').click());
		const anoriTheme = JSON.parse(anoriFile.text);
		testPage.check('a theme\'s Export… downloads that theme', anoriFile.name === 'quickdial-ng-theme-anori.json' && anoriTheme.style.accentColor === '#00794a', anoriFile.name);
		await testPage.dial().locator('#ThemeFile').setInputFiles(jsonFile('c.json', { format: 'quickdial-ng-theme', version: 1, name: 'Classic', style: { backgroundColor: '#222222' } }));
		await themeSaved('the theme to be imported', 'Classic (imported)');
		const namesAfterImport = await themeNames(testPage);
		testPage.check('Import theme adds it (a built-in name gets "(imported)")', namesAfterImport.includes('Classic (imported)'), namesAfterImport);
		await testPage.dial().locator('#ThemeFile').setInputFiles(jsonFile('b.json', backup));
		await testPage.waitFor('the theme message', () => /backup/.test(frameWindow('dial').ThemeStatus.textContent));
		const backupAsThemeStatus = await statusText(testPage, 'ThemeStatus');
		testPage.check('importing a backup there says it is a backup', /full Quick Dial NG backup/.test(backupAsThemeStatus), backupAsThemeStatus);
		testPage.check('built-in themes have no Delete', (await themeCard(testPage, 'Anori').locator('button[aria-label="Delete"]').count()) === 0);
		await themeCard(testPage, 'Classic \\(imported\\)').locator('button[aria-label="Delete"]').click();
		await testPage.answer();
		await testPage.waitFor('the theme to be deleted', () => !backgroundPage().app.Themes.list.some(theme => theme.name === 'Classic (imported)'));
		const namesAfterDelete = await themeNames(testPage);
		testPage.check('Delete removes the theme after asking', testPage.same(namesAfterDelete, [...BUILTIN_THEMES, 'Saved one']), namesAfterDelete);
		await testPage.inHost(() => {
			const page = backgroundPage(), local = page.browser.storage.local;
			page.qdWorking = { set: local.set, remove: local.remove, error: page.console.error };
			local.set = local.remove = () => Promise.reject(new Error('disk full'));
			page.console.error = () => {}; // the failure is logged there
		});
		await themeCard(testPage, 'Saved one').locator('button[aria-label="Delete"]').click();
		await testPage.answer();
		await testPage.waitFor('the failed save to be said', () => /could not be saved/.test(frameWindow('dial').ThemeStatus.textContent));
		const notDeleted = { shown: await themeNames(testPage), stored: await testPage.inHost(() => backgroundPage().app.Themes.list.map(theme => theme.name)) };
		testPage.check('a theme change that can\'t be saved is said, and the theme stays', testPage.same(notDeleted.shown, [...BUILTIN_THEMES, 'Saved one'])
			&& testPage.same(notDeleted.stored, ['Saved one']), notDeleted);
		await testPage.inHost(() => {
			const page = backgroundPage();
			Object.assign(page.browser.storage.local, { set: page.qdWorking.set, remove: page.qdWorking.remove });
			page.console.error = page.qdWorking.error;
		});

		// ----- Grid › Thumbnails: New tiles get; Apply to tiles asks first -----
		await testPage.loadSettings('grid');
		const newTiles = await testPage.inDial(() => ({ value: GridNewTilePicture.value, choices: GridNewTilePicture.options.length }));
		testPage.check('New tiles get starts at a screenshot of the page, of three choices', newTiles.value === TILE_PICTURE.page && newTiles.choices === TILE_PICTURE_CHOICES, newTiles);
		await testPage.dial().locator('#GridNewTilePicture').selectOption(TILE_PICTURE.siteIconOrPage);
		const sourcesBefore = await testPage.inHost(() => JSON.stringify(backgroundPage().app.rootFolder.children.map(tile => tile.imageSource)));
		await testPage.dial().locator('#BtnApplyTilePicture').click();
		const applyDialog = await testPage.answer({ ok: false });
		const afterCancel = { status: await testPage.inDial(() => TilePictureStatus.textContent), dirty: await testPage.inDial(() => !BtnApply.disabled),
			sources: await testPage.inHost(() => JSON.stringify(backgroundPage().app.rootFolder.children.map(tile => tile.imageSource))) };
		testPage.check('Apply to tiles asks first; Cancel changes no tile; the choice waits for Apply', /Apply to your tiles/.test(applyDialog.title) && afterCancel.status === ''
			&& afterCancel.sources === sourcesBefore && afterCancel.dirty, [applyDialog.title, afterCancel]);
		await testPage.dial().locator('#BtnDiscard').click();

		// ----- Grid › Grid lines: off at first, with their settings turned off; drawn in the preview; applied as part of the look -----
		// The line fields that are turned off, and the lines drawn in the grid preview (its path, or null)
		const lineForm = () => testPage.inDial(() => {
			const drawn = GridPreviewLines.querySelector('path');
			return { show: GridLinesShow.value, off: [GridLinesStyle, GridLinesColor, GridLinesWidth, GridLinesOpacity, GridLinesFrame].filter(field => field.disabled).length,
				preview: drawn && { lines: (drawn.getAttribute('d').match(/M/g) || []).length, stroke: drawn.getAttribute('stroke'), dashes: drawn.getAttribute('stroke-dasharray') } };
		});
		const linesOff = await lineForm();
		testPage.check('grid lines start at Never, their settings turned off and none in the preview', linesOff.show === GRID_LINES.never && linesOff.off === GRID_LINE_FIELDS
			&& linesOff.preview === null, linesOff);
		await testPage.dial().locator('#GridLinesShow').selectOption(GRID_LINES.always);
		await testPage.dial().locator('#GridLinesStyle').selectOption(LINE_STYLE_DASHED);
		await testPage.dial().locator('#GridLinesOpacity').fill('50');
		await testPage.dial().locator('#GridLinesFrame').check();
		const linesOn = { form: await lineForm(), grid: await testPage.inDial(() => [+GridRows.value, +GridColumns.value]), status: await testPage.inDial(() => Status.textContent) };
		const [previewRows, previewColumns] = linesOn.grid;
		testPage.check('Always: the settings turned on, the lines drawn in the preview between its cells and around them', linesOn.form.off === 0
			&& linesOn.form.preview.lines === previewRows - 1 + previewColumns - 1 + 1 && linesOn.form.preview.stroke === 'rgba(255, 255, 255, 0.5)' && linesOn.form.preview.dashes
			&& linesOn.status.startsWith('Not applied yet: 4 changes'), linesOn);
		await testPage.dial().locator('#BtnApply').click();
		await testPage.waitFor('the lines to be applied', () => backgroundPage().app.settings.grid.lines.show === 1);
		await applyFinished(testPage);
		const appliedLines = await testPage.inHost(() => mockState.storage.settings.grid.lines);
		testPage.check('Apply stores the grid lines', testPage.same(appliedLines, { show: 1, style: 1, color: '#ffffff', width: 1, opacity: 0.5, frame: true }), appliedLines);
		await changeSettings(testPage, { grid: { lines: { show: 0, style: 0, opacity: 0.3, frame: false } } });
	}
};
