// Themes (app.Themes in js/background/settings.js; the Themes tab, js/settingsthemes.js; the dial's styles in
// js/grid.js): custom themes stored by the background page, and putting a theme on the dial from Settings.
//
// Starts from: a fresh profile with the standard bookmarks (lib/fixtures.js), Classic look.
// The steps build on each other:
//   1. the background page stores a custom theme list (cleaned) and reloads it after a restart
//   2. with one custom theme ("Mine") and a background picture set, Settings › Themes: Use Anori,
//      Apply; the dial then draws Anori; finally Classic is put back
//   3. Use Anori offers nothing; Use Desktop offers site icons for new tiles, then Apply to tiles: every tile
//      gets the site's icon; once that is applied, Desktop offers nothing more
// Related: the theme rules (value checks, theme files) are unit tests (unit/themes.test.js); the
// Themes tab's Save / Export / Import / Delete buttons are in settings-page.js.
'use strict';
const { BUILTIN_THEMES, freshProfile } = require('../lib/fixtures');

// Runs in the Settings page: is the Themes tab shown, the names of the theme cards, and those marked "In use"
const themeCards = () => ({ tab: !document.getElementById('TabThemes').hidden, cards: [...document.querySelectorAll('.qd-theme .qd-theme-name')].map(heading => heading.firstChild.textContent),
	current: [...document.querySelectorAll('.qd-theme.is-current .qd-theme-name')].map(heading => heading.firstChild.textContent) });
// Anori's values in the Settings form (its accent colour; the title over the picture; glass level 6)
const ANORI = { accent: '#00794a', titlePosition: '1', glass: '6' };
// A pale yellow accent, and the darker shade of it the light pages write text in (QDCommon.accentInk)
const PALE_ACCENT = '#ffd400', PALE_ACCENT_INK = 'rgb(133, 110, 0)';
// Anori's accent and the default one (a theme without an accent), as the browser writes them in a gradient
const ANORI_ACCENT_RGB = 'rgb(0, 121, 74)', DEFAULT_ACCENT_RGB = 'rgb(0, 97, 224)';
// The built-in themes by their place in QDThemeList.BUILTIN (js/themelist.js, loaded by the Settings page only)
const CLASSIC_INDEX = 0, ANORI_INDEX = 1, DESKTOP_INDEX = 3;
// The kinds of picture new tiles get (QDCommon.TilePicture), and a tile's picture source (QDCommon.ImageSource)
const TilePicture = { siteIcon: 1 }, ImageSource = { siteIcon: 1 };
// The type of a bookmark tile (QDCommon.TileType)
const TileType = { bookmark: 2 };
// ms Apply to tiles may take: each test site is asked for its icons
const ICONS_TIMEOUT = 30000;
// Runs on the host page: the picture source of each bookmark tile on the dial's first page (undefined: a screenshot)
const tileSources = bookmarkType => backgroundPage().app.rootFolder.children.filter(tile => tile.type === bookmarkType).map(tile => tile.imageSource);

module.exports = {
	title: 'Custom themes saved and reloaded; Use, Apply and Classic in Settings; the dial draws the theme; icon themes offer site icons',
	async run(testPage) {
		await freshProfile(testPage);

		// ----- custom themes stored by the background page -----
		await testPage.inHost(() => backgroundPage().app.Themes.save([{ name: 'Mine', description: 'test', style: { backgroundColor: '#112233', grid: { cells: { borderRadius: 9 } } } },
			{ name: 'Classic', style: {} }, { name: 'mine', style: {} }, { nameless: true }]));
		const storedThemes = await testPage.inHost(() => mockState.storage.themes);
		testPage.check('custom themes saved; built-in names, duplicates and broken entries dropped', storedThemes.length === 1 && storedThemes[0].name === 'Mine'
			&& storedThemes[0].style.grid.cells.borderRadius === 9 && storedThemes[0].style.grid.cells.margin === 4, storedThemes.map(theme => theme.name));
		await testPage.loadBg();
		const reloadedNames = await testPage.inHost(() => backgroundPage().app.Themes.list.map(theme => theme.name));
		testPage.check('custom themes are loaded after a restart', testPage.same(reloadedNames, ['Mine']), reloadedNames);
		await testPage.inHost(() => backgroundPage().app.Themes.save([]));
		testPage.check('an empty list removes the stored key', !(await testPage.inHost(() => 'themes' in mockState.storage)));
		await testPage.inHost(() => backgroundPage().app.Themes.save([{ name: 'Mine', style: { backgroundColor: '#112233' } }]));

		// ----- Settings › Themes: Use Anori, Apply, the dial follows; rows, columns and the background picture are kept -----
		await testPage.inHost(() => { backgroundPage().app.settings.backgroundImage = 'url(/img/back.svg)'; });
		const layout = () => testPage.inHost(() => {
			const settings = backgroundPage().app.settings;
			return { rows: settings.grid.rows, columns: settings.grid.columns, ratio: settings.grid.ratioX + ':' + settings.grid.ratioY, picture: settings.backgroundImage };
		});
		const layoutBefore = await layout();
		await testPage.loadSettings('themes');
		const themesTab = await testPage.inDial(themeCards);
		testPage.check('the Themes tab lists the built-in and custom themes, Classic in use', themesTab.tab && testPage.same(themesTab.cards, [...BUILTIN_THEMES, 'Mine']) && testPage.same(themesTab.current, ['Classic']), themesTab);
		const sampleHeaders = await testPage.inDial(indexes => indexes.map(index => getComputedStyle(document.querySelectorAll('.qd-theme')[index].querySelector('.qd-tile-img')).backgroundImage), [CLASSIC_INDEX, ANORI_INDEX]);
		testPage.check('a theme card\'s sample page has its header bar in that theme\'s accent (Firefox blue without one)',
			sampleHeaders[0].includes(DEFAULT_ACCENT_RGB) && sampleHeaders[1].includes(ANORI_ACCENT_RGB), sampleHeaders);
		await testPage.dial().locator('.qd-theme').nth(ANORI_INDEX).locator('button', { hasText: 'Use' }).click();
		const formWithAnori = await testPage.inDial(() => ({ accent: AccentColor.value, titlePosition: GridCellsTitlePosition.value, glass: GridCellsBackgroundOpacity.value, dirty: !BtnApply.disabled,
			current: [...document.querySelectorAll('.qd-theme.is-current .qd-theme-name')].map(heading => heading.firstChild.textContent),
			gradientRow: !BackgroundGradientRow.hidden, accented: document.documentElement.classList.contains('qd-accented') }));
		testPage.check('"Use" fills the form with Anori', formWithAnori.accent === ANORI.accent && formWithAnori.titlePosition === ANORI.titlePosition && formWithAnori.glass === ANORI.glass
			&& testPage.same(formWithAnori.current, ['Anori']) && formWithAnori.dirty && formWithAnori.gradientRow && formWithAnori.accented, formWithAnori);
		// the selected section's text, once its colour has faded to the new one (.qd-tab's transition)
		await testPage.inDial(accent => window.QDUI.setAccent(accent), PALE_ACCENT);
		const paleAccentTab = await testPage.waitFor('the darker shade', expected => {
			const color = getComputedStyle(frameWindow('dial').document.querySelector('.qd-tab[aria-selected="true"]')).color;
			return color === expected && color;
		}, PALE_ACCENT_INK);
		await testPage.inDial(() => window.QDUI.setAccent(AccentColor.value));
		testPage.check('a pale accent is darkened where it is text (the selected section)', paleAccentTab === PALE_ACCENT_INK, paleAccentTab);
		testPage.check('the dial is not changed before Apply', (await testPage.inHost(() => backgroundPage().app.settings.accentColor)) === null);
		await testPage.dial().locator('#BtnApply').click();
		await testPage.waitFor('the theme to be applied', () => backgroundPage().app.settings.accentColor);
		await testPage.idle();
		const applied = await testPage.inHost(anoriIndex => {
			const settings = backgroundPage().app.settings, Themes = backgroundPage().QDThemes, anori = frameWindow('dial').QDThemeList.BUILTIN[anoriIndex];
			return { accent: settings.accentColor, gradient: !!settings.backgroundGradient, isAnori: Themes.equal(Themes.extract(settings), anori.style) };
		}, ANORI_INDEX);
		const layoutAfter = await layout();
		testPage.check('Apply puts Anori on; layout and background picture are kept', applied.accent === ANORI.accent && applied.gradient && applied.isAnori
			&& testPage.same(layoutAfter, layoutBefore), [applied, layoutBefore, layoutAfter]);

		// ----- the dial draws the theme; Classic brings the original look back -----
		await testPage.loadDial();
		const drawn = await testPage.inDial(() => {
			const link = document.querySelector('table.qd-grid a:not(.is-empty)'), linkStyle = getComputedStyle(link), titleStyle = getComputedStyle(link.lastChild);
			return { background: getComputedStyle(document.body).backgroundImage.slice(0, 40), radius: linkStyle.borderTopLeftRadius, blur: linkStyle.backdropFilter, shadow: linkStyle.boxShadow !== 'none',
				titlePosition: titleStyle.position, panelHeight: link.firstChild.offsetHeight, linkHeight: link.clientHeight };
		});
		testPage.check('the dial draws Anori: picture over the gradient, glass, shadow, title over the picture', drawn.background.startsWith('url(') && drawn.background.includes('back.svg')
			&& drawn.radius === '14px' && drawn.blur === 'blur(14px)' && drawn.shadow && drawn.titlePosition === 'absolute' && drawn.panelHeight === drawn.linkHeight, drawn);
		const classicBack = await testPage.inHost(() => {
			const app = backgroundPage().app, Themes = backgroundPage().QDThemes, settings = JSON.parse(JSON.stringify(app.settings));
			Themes.apply(settings, Themes.CLASSIC); // the Classic theme's style (the background page has no theme list)
			return app.Settings.update(settings).then(() => Themes.equal(Themes.extract(app.settings), Themes.CLASSIC));
		});
		testPage.check('Classic brings the original look back', classicBack);

		// ----- a theme drawn for icons offers site icons for new tiles, and Apply to tiles; the tiles' pictures stay until then -----
		await testPage.loadSettings('themes');
		await testPage.dial().locator('.qd-theme').nth(ANORI_INDEX).locator('button', { hasText: 'Use' }).click();
		testPage.check('a theme not drawn for icons offers nothing', (await testPage.dial().locator('#ThemeStatus button').count()) === 0);
		const sourcesBefore = await testPage.inHost(tileSources, TileType.bookmark);
		await testPage.dial().locator('.qd-theme').nth(DESKTOP_INDEX).locator('button', { hasText: 'Use' }).click();
		const offer = testPage.dial().locator('#ThemeStatus button', { hasText: 'Use site icons for new tiles' });
		testPage.check('Desktop offers site icons for new tiles; the tiles keep their pictures', (await offer.count()) === 1
			&& testPage.same(await testPage.inHost(tileSources, TileType.bookmark), sourcesBefore), sourcesBefore);
		await offer.click();
		const chosen = await testPage.inDial(() => ({ value: GridNewTilePicture.value, dirty: !BtnApply.disabled, buttons: [...ThemeStatus.querySelectorAll('button')].map(button => button.textContent) }));
		testPage.check('it chooses the site\'s icon under New tiles get, and offers Apply to tiles', chosen.value === String(TilePicture.siteIcon) && chosen.dirty
			&& testPage.same(chosen.buttons, ['Apply to tiles…']), chosen);
		await testPage.dial().locator('#ThemeStatus button').click();
		const askedFirst = await testPage.answer();
		await testPage.waitFor('the tiles\' new pictures', () => /Tiles with new pictures/.test(frameWindow('dial').ThemeStatus.textContent), null, ICONS_TIMEOUT);
		const sourcesAfter = await testPage.inHost(tileSources, TileType.bookmark);
		testPage.check('Apply to tiles asks first, then every tile shows the site\'s icon (a letter tile: the test sites have none)', /Apply to your tiles/.test(askedFirst.title)
			&& sourcesAfter.length > 0 && sourcesAfter.every(source => source === ImageSource.siteIcon), [askedFirst.title, sourcesAfter]);
		await testPage.dial().locator('#BtnApply').click();
		await testPage.waitFor('New tiles get to be applied', kind => backgroundPage().app.settings.grid.newTilePicture === kind, TilePicture.siteIcon);
		await testPage.loadSettings('themes');
		await testPage.dial().locator('.qd-theme').nth(CLASSIC_INDEX).locator('button', { hasText: 'Use' }).click(); // Desktop is in use: its Use button is off
		await testPage.dial().locator('.qd-theme').nth(DESKTOP_INDEX).locator('button', { hasText: 'Use' }).click();
		testPage.check('once new tiles get icons, nothing more is offered', (await testPage.dial().locator('#ThemeStatus button').count()) === 0);
	}
};
