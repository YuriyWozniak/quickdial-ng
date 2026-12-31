// The dial page (dial.html, js/dial.js, js/grid.js, js/dialbg.js): how it draws the tiles and their pictures, the
// background colour it paints before the background page answers, folders and the Back tile, pages,
// drag and drop, and the grid lines. Editing from the dial (its context menu) is in dial-edit.js.
//
// Starts from: the standard bookmarks (lib/fixtures.js) with every tile holding a picture (makeVersion4),
// so tiles keep their titles ("Site 1"...) and nothing is downloaded.
// The steps build on each other:
//   1. tiles and pictures; settings it shows already, told again; the colour (changed to #123456, kept from then on)
//   2. the folder "Folder" (f1, holding Site 7) opened by its link: a new colour (then #123456 again), Back opened alone
//      and from the dial; opened from the dial in the same page, with the browser's Back and Forward; without the Back tile
//   3. pages: the grid set to 1 row of 3 cells (7 tiles: 3 pages at the top, 1 in the folder), Page Down, the wheel
//      (one page per gesture), then 1 cell in the folder,
//      which then gets a grid of its own (2 rows of 3) and loses it again
//   4. drag and drop: the grid set to 2 rows of 4; tiles swapped at the top and in the folder
//   5. grid lines on that grid: inner lines, the frame, "While dragging", and none again
// Drags are synthetic drag events: Playwright's mouse drag doesn't reach into the frame.
'use strict';
const { freshProfile, makeVersion4, changeSettings } = require('../lib/fixtures');

// The tiles the dial shows, in cell order: "bookmark:Site 1", "folder:Folder", "back:Back", "-" for an empty cell
const shownTiles = testPage => testPage.inDial(() => [...document.querySelectorAll('table.qd-grid a')]
	.map(link => link.className === 'is-empty' ? '-' : link.className.slice('is-'.length) + ':' + link.lastChild.innerText));
// The top folder's tiles in the background page, by bookmark id ('-' for a gap)
const tileIds = testPage => testPage.inHost(() => backgroundPage().app.rootFolder.children.map(tile => tile.id || '-'));
// A drag from one cell to another (or with the given drag data), as synthetic drag events.
// Returns the drop effect the target cell offers while dragging over it ('move' or 'none'): read
// from the dial's dragover handler, since synthetic events don't keep it.
const drag = (testPage, fromCell, toCell, dragData) => testPage.inDial(([fromIndex, toIndex, data]) => {
	const cells = document.querySelectorAll('table.qd-grid td'), dataTransfer = new DataTransfer();
	if (data) dataTransfer.setData('text/plain', JSON.stringify(data));
	else cells[fromIndex].firstChild.dispatchEvent(new DragEvent('dragstart', { dataTransfer, bubbles: true, cancelable: true }));
	const probe = { getData: format => dataTransfer.getData(format), dropEffect: '' };
	dialPage._onDragOver({ target: cells[toIndex].firstChild, dataTransfer: probe, preventDefault() {} });
	cells[toIndex].firstChild.dispatchEvent(new DragEvent('dragover', { dataTransfer, bubbles: true, cancelable: true }));
	cells[toIndex].firstChild.dispatchEvent(new DragEvent('drop', { dataTransfer, bubbles: true, cancelable: true }));
	return probe.dropEffect;
}, [fromCell, toCell, dragData || null]);
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

// Values of settings that are a choice from a list (QDThemes.ClickEffect, QDThemes.HoverEffect)
const ClickEffect = { none: 0, pulseRing: 5 }, HoverEffect = { none: 0, smoothLift: 2 };
// When grid lines show and how they are drawn (QDThemes.GridLines, QDThemes.LineStyle), and the widest line (QDThemes.LINE_MAX_WIDTH)
const GridLines = { never: 0, always: 1, whileDragging: 2 }, LineStyle = { dashed: 1 }, LINE_MAX_WIDTH = 8;
// Mouse buttons (MouseEvent.button)
const MouseButton = { left: 0, middle: 1, right: 2 };
// The dial's safety net: it loads again if the background page hasn't answered after 500 ms (js/dial.js)
const PAST_SAFETY_NET = 700;
// A picture's data URL longer than this is one of the large test screenshots, shorter the small new one
const LARGE_PICTURE = 1000;

module.exports = {
	title: 'Dial: pictures, early colour, pages, folders and Back, drag and drop, grid lines',
	async run(testPage) {
		await freshProfile(testPage);
		await makeVersion4(testPage);
		await testPage.loadBg();

		// ----- tiles and pictures -----
		await testPage.loadDial();
		await testPage.waitFor('the pictures', () => [...frameWindow('dial').document.querySelectorAll('table.qd-grid a.is-bookmark')].filter(link => link.firstChild.style.backgroundImage.includes('data:image/webp')).length === 6);
		const tilesShown = await shownTiles(testPage);
		testPage.check('the dial shows 6 tiles with their WebP pictures and the folder', testPage.same(tilesShown.slice(0, 7), ['Site 1', 'Site 2', 'Site 3', 'Site 4', 'Site 5', 'Site 6'].map(title => 'bookmark:' + title).concat('folder:Folder')), tilesShown);
		const pictureSizeBefore = await testPage.inDial(() => document.querySelector('table.qd-grid a').firstChild.style.backgroundImage.length);
		await testPage.inHost(() => {
			const app = backgroundPage().app, canvas = document.createElement('canvas');
			canvas.width = 40; canvas.height = 30;
			return app.Images.setTileImage(app.rootFolder.children[0], canvas.toDataURL('image/webp')).then(() => app.tilesChanged());
		});
		const pictureSizeAfter = await testPage.waitFor('the new picture', maxSize => { const size = frameWindow('dial').document.querySelector('table.qd-grid a').firstChild.style.backgroundImage.length; return size < maxSize && size; }, LARGE_PICTURE);
		testPage.check('a changed picture (refresh, capture) shows up', pictureSizeBefore > LARGE_PICTURE && pictureSizeAfter > 0, [pictureSizeBefore, pictureSizeAfter]);
		const pageTitle = await testPage.inDial(() => document.title);
		testPage.check('the page title is the folder\'s', pageTitle === 'Quick Dial', pageTitle);
		const waitedToDraw = await testPage.inDial(() => '_waitingForBackground' in dialPage);
		testPage.check('the background page had loaded: the dial drew at once, without asking and waiting for it', !waitedToDraw, waitedToDraw);

		// ----- settings it shows already (at browser start, settingsChanged comes after the first drawing): not built again -----
		await testPage.inDial(() => {
			window.qdSettingsHeard = 0;
			window.qdGridBuilds = 0;
			const changed = dialPage.Settings._changed, initGrid = dialGrid.initGrid;
			dialPage.Settings._changed = settings => { window.qdSettingsHeard++; changed(settings); };
			dialGrid.initGrid = (...args) => { window.qdGridBuilds++; return initGrid.apply(dialGrid, args); };
		});
		await testPage.inHost(() => { const app = backgroundPage().app; app.settingsChanged(); });
		await testPage.waitFor('the settings heard', () => frameWindow('dial').qdSettingsHeard === 1);
		const sameSettingsBuilds = await testPage.inDial(() => window.qdGridBuilds);
		testPage.check('settings it shows already: the grid is not built again', sameSettingsBuilds === 0, sameSettingsBuilds);

		// ----- the background colour, painted before the background page answers -----
		const rememberedColor = () => testPage.inHost(() => backgroundPage().localStorage.getItem('dialBackgroundColor'));
		const initialColor = await rememberedColor();
		testPage.check('the background colour is remembered for the dial', initialColor === (await testPage.inHost(() => backgroundPage().app.settings.backgroundColor)), initialColor);
		await changeSettings(testPage, { backgroundColor: '#123456' });
		const changedColor = await rememberedColor();
		testPage.check('a changed colour is remembered', changedColor === '#123456', changedColor);
		const newSettingsBuilds = await testPage.waitFor('the grid built for the new settings', () => frameWindow('dial').qdGridBuilds);
		testPage.check('new settings: the grid is built again, once', newSettingsBuilds === 1, newSettingsBuilds);
		await testPage.inHost(() => { // the background page is still loading
			const app = backgroundPage().app;
			app.isReady = false;
			app.ready = new Promise(resolve => { window.releaseBackgroundPage = () => { app.isReady = true; resolve(); }; });
		});
		await testPage.inHost(() => loadFrame('dial', 'dial.html'));
		await sleep(PAST_SAFETY_NET); // past the dial's safety net, which must not start a second load
		const whileLoading = await testPage.inHost(() => {
			const dialWindow = frameWindow('dial');
			return { html: dialWindow.document.documentElement.style.backgroundColor, drawn: !!dialWindow.dialPage.settings, listeners: (mockState.listeners['rt.onMessage.dial'] || []).length };
		});
		testPage.check('while the background page loads: its colour, nothing drawn, no retry', whileLoading.html === 'rgb(18, 52, 86)' && !whileLoading.drawn && whileLoading.listeners === 0, whileLoading);
		await testPage.inHost(() => window.releaseBackgroundPage());
		const onceReady = await testPage.waitFor('the dial to draw', () => {
			const dialWindow = frameWindow('dial'), tiles = dialWindow.document.querySelectorAll('table.qd-grid a:not(.is-empty)').length;
			return tiles && { html: dialWindow.document.documentElement.style.backgroundColor, body: dialWindow.getComputedStyle(dialWindow.document.body).backgroundColor,
				tiles, listeners: (mockState.listeners['rt.onMessage.dial'] || []).length };
		});
		testPage.check('the dial draws once the background page is ready, listening once', onceReady.html === '' && onceReady.body === 'rgb(18, 52, 86)' && onceReady.listeners === 1, onceReady);

		// ----- folders and Back -----
		const folderLink = await testPage.inDial(() => document.querySelector('table.qd-grid a.is-folder').getAttribute('href'));
		testPage.check('a folder tile opens the dial on that folder', folderLink === '?bg=%23123456&path=%2FFolder', folderLink);
		await testPage.loadDial(folderLink);
		const folderDial = { tiles: (await shownTiles(testPage)).filter(tile => tile !== '-'), title: await testPage.inDial(() => document.title),
			back: await testPage.inDial(() => document.querySelector('table.qd-grid a.is-back').getAttribute('href')) };
		testPage.check('a folder\'s dial: Back first (a link to the folder above), then its tiles', testPage.same(folderDial.tiles, ['back:Back', 'bookmark:Site 7'])
			&& folderDial.title === 'Folder' && folderDial.back === '?bg=%23123456', folderDial);
		await changeSettings(testPage, { backgroundColor: '#654321' });
		await testPage.waitFor('the folder\'s dial to follow', () => frameWindow('dial').dialPage.settings.backgroundColor === '#654321');
		const folderColor = await testPage.inDial(() => getComputedStyle(document.body).backgroundColor);
		testPage.check('a folder\'s dial opened with its link\'s colour (?bg=) follows a new colour', folderColor === 'rgb(101, 67, 33)', folderColor);
		await changeSettings(testPage, { backgroundColor: '#123456' });
		const menuOn = selector => testPage.inDial(async linkSelector => {
			const link = document.querySelector(linkSelector), hrefBefore = link.getAttribute('href');
			link.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
			const isLinkForMenu = link.hasAttribute('href');
			await new Promise(resolve => setTimeout(resolve));
			return { isLinkForMenu, isLinkAfter: !!hrefBefore && link.getAttribute('href') === hrefBefore };
		}, selector);
		const menus = { back: await menuOn('a.is-back'), tile: await menuOn('a.is-bookmark') };
		testPage.check('a right click on Back opens the dial\'s menu, not a tile\'s: no link for that moment, the same link after it', testPage.same(menus,
			{ back: { isLinkForMenu: false, isLinkAfter: true }, tile: { isLinkForMenu: true, isLinkAfter: true } }), menus);
		// Back in a folder's dial opened alone (a new tab, a link): no dial to go back to, so the folder above opens in its place
		await testPage.inDial(() => { window.qdWentBack = 0; window.history.back = () => { window.qdWentBack++; }; });
		await testPage.dial().locator('table.qd-grid a.is-back').click();
		await testPage.waitFor('the top folder', () => { const shown = frameWindow('dial'); return shown.dialPage && shown.dialPage.path === '/' && shown.document.querySelector('table.qd-grid a.is-bookmark'); });
		const afterBack = { wentBack: await testPage.inDial(() => window.qdWentBack), tiles: (await shownTiles(testPage)).slice(0, 1) };
		testPage.check('Back in a folder\'s dial opened alone opens the folder above', afterBack.wentBack === 0 && testPage.same(afterBack.tiles, ['bookmark:Site 1']), afterBack);
		// Back in a folder opened from the dial in the same tab: back in the tab's history, so the dial isn't in it twice
		await testPage.dial().locator('table.qd-grid a.is-folder').click();
		await testPage.waitFor('the folder', () => { const shown = frameWindow('dial'); return shown.dialPage && shown.dialPage.path === '/Folder/' && shown.document.querySelector('table.qd-grid a.is-back'); });
		await testPage.inDial(() => { window.qdWentBack = 0; window.history.back = () => { window.qdWentBack++; }; });
		await testPage.dial().locator('table.qd-grid a.is-back').click();
		const fromDial = await testPage.inDial(() => ({ wentBack: window.qdWentBack, path: dialPage.path }));
		testPage.check('Back in a folder opened from the dial goes back in the tab\'s history', fromDial.wentBack === 1 && fromDial.path === '/Folder/', fromDial);

		// ----- folders open in the page: the browser's own Back and Forward, double clicks, a dialog, a folder that is gone -----
		await testPage.loadDial();
		await testPage.inDial(() => { window.qdSamePage = true; });
		const dialState = () => testPage.inDial(() => ({ path: dialPage.path, page: dialGrid.page, title: document.title, address: location.search, isSamePage: window.qdSamePage === true }));
		const waitForPath = path => testPage.waitFor('the dial on ' + path, shownPath => {
			const shown = frameWindow('dial'), title = shownPath === '/' ? 'Quick Dial' : 'Folder';
			return shown.dialPage && shown.dialPage.path === shownPath && shown.document.title === title;
		}, path);
		const travel = steps => testPage.inDial(count => { window.history.go(count); }, steps);
		await testPage.dial().locator('table.qd-grid a.is-folder').click();
		await waitForPath('/Folder/');
		const openedInPage = { ...await dialState(), tiles: (await shownTiles(testPage)).filter(tile => tile !== '-') };
		testPage.check('a click on a folder shows it in the same page, under its own address and title', testPage.same(openedInPage, { path: '/Folder/', page: 1, title: 'Folder',
			address: '?bg=%23123456&path=%2FFolder', isSamePage: true, tiles: ['back:Back', 'bookmark:Site 7'] }), openedInPage);
		await travel(-1);
		await waitForPath('/');
		const wentBackInPage = { ...await dialState(), first: (await shownTiles(testPage))[0] };
		await travel(1);
		await waitForPath('/Folder/');
		const wentForwardInPage = await dialState();
		testPage.check('the browser\'s Back and Forward go between the folders, in the same page', wentBackInPage.isSamePage && wentBackInPage.address === '' && wentBackInPage.first === 'bookmark:Site 1'
			&& wentForwardInPage.isSamePage && wentForwardInPage.title === 'Folder', { wentBackInPage, wentForwardInPage });
		const historyLength = await testPage.inDial(() => history.length);
		await testPage.dial().locator('table.qd-grid a.is-back').click();
		await waitForPath('/');
		const afterBackTile = await testPage.inDial(() => ({ isSamePage: window.qdSamePage === true, historyLength: history.length }));
		testPage.check('the Back tile does too, without a new place in the history', testPage.same(afterBackTile, { isSamePage: true, historyLength }), afterBackTile);
		// The second click of a double click lands on the tile that took the folder's cell: moved to the cell of the folder's one tile
		const doubleClicked = await testPage.inDial(async () => {
			const cells = document.querySelectorAll('table.qd-grid td'), folder = document.querySelector('table.qd-grid a.is-folder'), followed = [];
			const clickOn = (link, detail) => { link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail })); };
			const onClick = e => { followed.push(e.target.closest('a').className); e.preventDefault(); };
			clickOn(folder, 1);
			while (document.title !== 'Folder') await new Promise(resolve => setTimeout(resolve));
			document.addEventListener('click', onClick);
			clickOn(cells[1].firstChild, 2);
			const second = [...followed];
			clickOn(cells[1].firstChild, 1);
			document.removeEventListener('click', onClick);
			return { second, next: followed };
		});
		testPage.check('a double click on a folder doesn\'t open the tile under it too; the next click does', testPage.same(doubleClicked, { second: [], next: ['is-bookmark'] }), doubleClicked);
		const elsewhere = await testPage.inDial(() => {
			const back = document.querySelector('table.qd-grid a.is-back'), left = [];
			const keepHere = e => { left.push(!e.defaultPrevented); e.preventDefault(); };
			document.addEventListener('click', keepHere);
			for (const key of ['ctrlKey', 'shiftKey', 'metaKey']) back.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, [key]: true }));
			document.removeEventListener('click', keepHere);
			return { left, path: dialPage.path };
		});
		testPage.check('a click with Ctrl, Shift or Cmd is the browser\'s: a new tab or window', testPage.same(elsewhere, { left: [true, true, true], path: '/Folder/' }), elsewhere);
		await testPage.inDial(() => { dialPage.createBookmark(); });
		await testPage.waitFor('the dialog', () => frameWindow('dial').document.querySelector('.qd-dialog'));
		await travel(-1);
		await testPage.waitFor('the top folder in a new page', () => { const shown = frameWindow('dial'); return !shown.qdSamePage && shown.dialPage && shown.dialPage.path === '/' && shown.document.title === 'Quick Dial'; });
		testPage.check('the browser\'s Back leaves an open dialog behind', !(await testPage.inDial(() => document.querySelector('.qd-dialog'))));
		await testPage.loadDial(folderLink);
		await changeSettings(testPage, { grid: { backNode: false } });
		await testPage.waitFor('the dial to follow', () => !frameWindow('dial').document.querySelector('table.qd-grid a.is-back'));
		const tilesWithoutBack = (await shownTiles(testPage)).filter(tile => tile !== '-');
		testPage.check('without the Back tile setting, no Back tile', testPage.same(tilesWithoutBack, ['bookmark:Site 7']), tilesWithoutBack);
		await changeSettings(testPage, { grid: { backNode: true } });

		// ----- the click effect: on a left or middle mouse down on a tile, never on an empty cell or a right click -----
		// Mouse down with a button on the cell's tile; whether the tile then plays the effect
		const pressTile = (cellIndex, button) => testPage.inDial(([cell, pressedButton]) => {
			const link = document.querySelectorAll('table.qd-grid td')[cell].firstChild;
			link.dispatchEvent(new MouseEvent('mousedown', { button: pressedButton, bubbles: true }));
			const playing = link.classList.contains('is-clicked');
			link.classList.remove('is-clicked'); // the tile list (shownTiles) reads the class names
			return playing;
		}, [cellIndex, button]);
		testPage.check('no click effect by default', !(await pressTile(1, MouseButton.left)));
		await changeSettings(testPage, { grid: { cells: { clickEffect: ClickEffect.pulseRing } } });
		await testPage.waitFor('the dial to follow', () => [...frameWindow('dial').document.styleSheets].some(sheet => [...sheet.cssRules].some(rule => rule.name === 'qd-click-ring')));
		const effectPlayed = [await pressTile(0, MouseButton.left), await pressTile(1, MouseButton.middle), await pressTile(1, MouseButton.right), await pressTile(5, MouseButton.left)];
		testPage.check('the click effect plays on Back and a tile, left or middle button only, not on an empty cell', testPage.same(effectPlayed, [true, true, false, false]), effectPlayed);
		await changeSettings(testPage, { grid: { cells: { clickEffect: ClickEffect.none } } });

		// ----- reduced motion (Windows' "Show animations" off): a smooth hover still fades colours, nothing moves -----
		// What a tile and its title fade on hover (computed transition properties)
		const hoverTransitions = () => testPage.inDial(() => {
			const link = document.querySelector('table.qd-grid a.is-bookmark');
			return { link: getComputedStyle(link).transitionProperty, title: getComputedStyle(link.lastChild).transitionProperty };
		});
		await changeSettings(testPage, { grid: { cells: { hoverEffect: HoverEffect.smoothLift } } });
		await testPage.waitFor('the dial to follow', () => frameWindow('dial').getComputedStyle(frameWindow('dial').document.querySelector('table.qd-grid a.is-bookmark')).transitionProperty.includes('transform'));
		await testPage.page.emulateMedia({ reducedMotion: 'reduce' });
		const reducedTransitions = await hoverTransitions();
		testPage.check('with reduced motion the hover fades colours and borders, without lifting or resizing',
			reducedTransitions.link === 'border-color, opacity, box-shadow, backdrop-filter' && reducedTransitions.title === 'color, background-color, border-color'
			&& (await testPage.inDial(() => matchMedia('(prefers-reduced-motion: reduce)').matches)), reducedTransitions);
		await testPage.page.emulateMedia({ reducedMotion: 'no-preference' });
		await changeSettings(testPage, { grid: { cells: { hoverEffect: HoverEffect.none } } });

		// ----- pages (mouse wheel, Page Down / Page Up) -----
		await testPage.loadDial();
		await changeSettings(testPage, { grid: { rows: 1, columns: 3 } });
		await testPage.waitFor('the 3-cell grid', () => frameWindow('dial').document.querySelectorAll('table.qd-grid td').length === 3);
		// [page, last page, then the titles on the page ('-' for an empty cell)]
		const currentPage = () => testPage.inDial(() => [dialGrid.page, dialGrid.maxPage, ...[...document.querySelectorAll('table.qd-grid a')].map(link => link.className === 'is-empty' ? '-' : link.lastChild.innerText)]);
		const pageDown = () => testPage.inDial(() => window.dispatchEvent(new KeyboardEvent('keyup', { key: 'PageDown' })));
		const wheel = deltaY => testPage.inDial(delta => window.dispatchEvent(new WheelEvent('wheel', { deltaY: delta })), deltaY);
		const WHEEL_STEP = 100, WHEEL_REST = await testPage.inDial(() => dialPage.WHEEL_REST), PAST_WHEEL_REST = WHEEL_REST + 100;
		const pagesSeen = [await currentPage()];
		await pageDown(); pagesSeen.push(await currentPage());
		await wheel(WHEEL_STEP); pagesSeen.push(await currentPage());
		await pageDown(); pagesSeen.push(await currentPage());
		await sleep(PAST_WHEEL_REST);
		await wheel(-WHEEL_STEP); pagesSeen.push(await currentPage());
		testPage.check('Page Down and the wheel turn pages, and stop at the last one', testPage.same(pagesSeen, [[1, 3, 'Site 1', 'Site 2', 'Site 3'], [2, 3, 'Site 4', 'Site 5', 'Site 6'],
			[3, 3, 'Folder', '-', '-'], [3, 3, 'Folder', '-', '-'], [2, 3, 'Site 4', 'Site 5', 'Site 6']]), pagesSeen);
		// A touchpad sends many wheel events for one swipe: one page for the whole of it, until the wheel rests
		await testPage.inDial(() => window.dispatchEvent(new KeyboardEvent('keyup', { key: 'PageUp' })));
		await sleep(PAST_WHEEL_REST);
		const SWIPE_EVENTS = 8;
		for (let i = 0; i < SWIPE_EVENTS; i++) { await wheel(WHEEL_STEP / 4); await sleep(WHEEL_REST / 6); }
		const afterSwipe = [(await currentPage())[0]];
		await sleep(PAST_WHEEL_REST);
		await wheel(WHEEL_STEP); afterSwipe.push((await currentPage())[0]);
		testPage.check('one wheel gesture turns one page, however long; the next one, after a rest, turns the next', testPage.same(afterSwipe, [2, 3]), afterSwipe);
		await testPage.dial().locator('table.qd-grid a.is-folder').click();
		await waitForPath('/Folder/');
		const inFolder = await currentPage();
		await testPage.dial().locator('table.qd-grid a.is-back').click();
		await waitForPath('/');
		const backOnPage = await currentPage();
		testPage.check('a folder opens on its first page, and Back returns to the page it was opened from', testPage.same([inFolder, backOnPage], [[1, 1, 'Back', 'Site 7', '-'], [3, 3, 'Folder', '-', '-']]), { inFolder, backOnPage });
		await testPage.inDial(() => { window.qdSamePage = true; dialPage.getFolder = () => Promise.resolve(null); }); // as the background page answers for a folder that is gone
		await travel(1);
		await testPage.waitFor('the page to load again', () => { const shown = frameWindow('dial'); return !shown.qdSamePage && shown.dialPage && shown.dialPage.path === '/Folder/' && shown.document.title === 'Folder'; });
		testPage.check('a folder that is gone has the page loaded again, not the tiles of the one before left on it', true);
		await testPage.loadDial('?path=%2FFolder');
		const folderPage = await currentPage();
		testPage.check('in a folder, Back takes a cell on every page', testPage.same(folderPage, [1, 1, 'Back', 'Site 7', '-']), folderPage);
		await changeSettings(testPage, { grid: { rows: 1, columns: 1 } });
		await testPage.waitFor('the 1-cell grid', () => frameWindow('dial').document.querySelectorAll('table.qd-grid td').length === 1);
		const oneCellFolder = await currentPage();
		testPage.check('a grid of one cell shows a folder\'s tiles, without Back', testPage.same(oneCellFolder, [1, 1, 'Site 7']), oneCellFolder);

		// ----- a folder's own rows and columns -----
		const setOwnGrid = grid => testPage.inHost(size => backgroundPage().app.Messages._updateTile({ id: 'f1', value: { grid: size } }), grid);
		await setOwnGrid({ rows: 2, columns: 3 });
		await testPage.waitFor('the folder\'s own grid', () => frameWindow('dial').document.querySelectorAll('table.qd-grid td').length === 6);
		const ownGridShown = { page: await currentPage(), rows: await testPage.inDial(() => dialGrid.grid.rows.length) };
		await testPage.loadDial('?path=%2FFolder');
		const ownGridReopened = { page: await currentPage(), rows: await testPage.inDial(() => dialGrid.grid.rows.length) };
		testPage.check('a folder with its own grid is drawn with it, at once in an open page and when opened; Back is there again', testPage.same(ownGridShown, { page: [1, 1, 'Back', 'Site 7', '-', '-', '-', '-'], rows: 2 })
			&& testPage.same(ownGridReopened, ownGridShown), [ownGridShown, ownGridReopened]);
		await testPage.loadDial();
		const topPage = await currentPage();
		testPage.check('the first page keeps the grid of the settings', testPage.same(topPage, [1, 7, 'Site 1']), topPage);
		await testPage.loadDial('?path=%2FFolder');
		await setOwnGrid(null);
		await testPage.waitFor('the grid of the settings', () => frameWindow('dial').document.querySelectorAll('table.qd-grid td').length === 1);
		testPage.check('without its own grid the folder has that of the settings again', testPage.same(await currentPage(), oneCellFolder), await currentPage());

		// ----- drag and drop: tiles swap places -----
		const folderTileIds = () => testPage.inHost(() => backgroundPage().app.rootFolder.children[6].children.map(tile => tile.id || '-'));
		await changeSettings(testPage, { grid: { rows: 2, columns: 4 } });
		await testPage.loadDial();
		await drag(testPage, 0, 7);
		await testPage.waitFor('the swap', () => backgroundPage().app.rootFolder.children[7] && backgroundPage().app.rootFolder.children[7].id === 'b1');
		await testPage.idle();
		await testPage.waitFor('the dial to follow', () => frameWindow('dial').document.querySelectorAll('table.qd-grid a')[7].className === 'is-bookmark');
		const afterMove = { ids: await tileIds(testPage), stored: await testPage.inHost(() => mockState.storage.node.children.map(tile => tile.id || '-')), shown: await shownTiles(testPage) };
		testPage.check('a tile dragged to an empty cell moves there, saved and shown', testPage.same(afterMove.ids, ['-', 'b2', 'b3', 'b4', 'b5', 'b6', 'f1', 'b1'])
			&& testPage.same(afterMove.stored, afterMove.ids) && afterMove.shown[0] === '-' && afterMove.shown[7] === 'bookmark:Site 1', afterMove);
		const dropEffectBack = await drag(testPage, 7, 0);
		await testPage.waitFor('the swap back', () => backgroundPage().app.rootFolder.children[0].id === 'b1');
		const idsAfterMoveBack = await tileIds(testPage);
		testPage.check('dragged back: the gap at the end is trimmed', testPage.same(idsAfterMoveBack, ['b1', 'b2', 'b3', 'b4', 'b5', 'b6', 'f1']) && dropEffectBack === 'move', [dropEffectBack, idsAfterMoveBack]);
		await drag(testPage, 1, 2);
		await testPage.waitFor('the swap', () => backgroundPage().app.rootFolder.children[1].id === 'b3');
		const idsAfterSwap = await tileIds(testPage);
		testPage.check('two tiles swap places', testPage.same(idsAfterSwap.slice(0, 3), ['b1', 'b3', 'b2']), idsAfterSwap);
		const dropEffectOtherFolder = await drag(testPage, null, 4, { parentId: 'other', index: 0 });
		await testPage.idle();
		testPage.check('a drag from another folder is refused', dropEffectOtherFolder === 'none' && testPage.same((await tileIds(testPage)).slice(0, 5), ['b1', 'b3', 'b2', 'b4', 'b5']), dropEffectOtherFolder);
		await testPage.loadDial('?path=%2FFolder');
		const dropEffectOnBack = await drag(testPage, 1, 0);
		await testPage.idle();
		testPage.check('the Back cell takes no drop (and a drop there changes nothing)', dropEffectOnBack === 'none' && (await folderTileIds())[0] === 'b7', dropEffectOnBack);
		const dropEffectInFolder = await drag(testPage, 1, 2);
		await testPage.waitFor('the move in the folder', () => backgroundPage().app.rootFolder.children[6].children[1] && backgroundPage().app.rootFolder.children[6].children[1].id === 'b7');
		const idsInFolder = await folderTileIds();
		testPage.check('in a folder, cells count after Back', testPage.same(idsInFolder, ['-', 'b7']), [dropEffectInFolder, idsInFolder]);

		// ----- grid lines: drawn under the tiles, taking no room; the frame; shown only while a tile is dragged -----
		await testPage.loadDial();
		// The lines each cell draws (its ::before) at the grid's corners, the cells' sizes, and whether the page scrolls
		const gridLines = () => testPage.inDial(() => {
			const cells = [...document.querySelectorAll('table.qd-grid td')], lastRow = document.querySelector('table.qd-grid tr:last-child');
			const edges = cell => {
				const style = getComputedStyle(cell, '::before');
				if (style.content === 'none') return null;
				const side = name => style['border' + name + 'Style'] === 'none' ? 0 : parseFloat(style['border' + name + 'Width']);
				return { start: side('Left'), end: side('Right'), top: side('Top'), bottom: side('Bottom'), color: style.borderRightColor || style.borderBottomColor, style: style.borderBottomStyle };
			};
			const root = document.documentElement;
			return { first: edges(cells[0]), last: edges(lastRow.lastElementChild), sizes: cells.map(cell => cell.offsetWidth + 'x' + cell.offsetHeight).join(),
				scrolls: root.scrollWidth > root.clientWidth || root.scrollHeight > root.clientHeight };
		});
		const waitForLines = isDrawn => testPage.waitFor('the dial to follow', drawn => {
			const cell = frameWindow('dial').document.querySelector('table.qd-grid td');
			return (frameWindow('dial').getComputedStyle(cell, '::before').content !== 'none') === drawn;
		}, isDrawn);
		const noLines = await gridLines();
		testPage.check('no grid lines by default', noLines.first === null && !noLines.scrolls, noLines);
		await changeSettings(testPage, { grid: { lines: { show: GridLines.always, width: LINE_MAX_WIDTH, style: LineStyle.dashed, color: '#ff0000', opacity: 1 } } });
		await waitForLines(true);
		const innerLines = await gridLines();
		testPage.check('lines between the cells only: none on the outer edges, cells the same size, no scrolling', innerLines.first.end === LINE_MAX_WIDTH
			&& innerLines.first.bottom === LINE_MAX_WIDTH && innerLines.first.start === 0 && innerLines.first.top === 0 && innerLines.last.end === 0 && innerLines.last.bottom === 0
			&& innerLines.first.style === 'dashed' && innerLines.first.color === 'rgb(255, 0, 0)' && innerLines.sizes === noLines.sizes && !innerLines.scrolls, innerLines);
		await changeSettings(testPage, { grid: { lines: { frame: true } } });
		await testPage.waitFor('the dial to follow', () => frameWindow('dial').getComputedStyle(frameWindow('dial').document.querySelector('table.qd-grid td'), '::before').borderTopStyle !== 'none');
		const framed = await gridLines();
		testPage.check('with the frame, the outer edges too, still without scrolling', [framed.first.start, framed.first.top, framed.last.end, framed.last.bottom].every(width => width === LINE_MAX_WIDTH)
			&& framed.sizes === noLines.sizes && !framed.scrolls, framed);
		await changeSettings(testPage, { grid: { lines: { show: GridLines.whileDragging } } });
		await testPage.waitFor('the dial to follow', () => frameWindow('dial').getComputedStyle(frameWindow('dial').document.querySelector('table.qd-grid td'), '::before').borderRightColor === 'rgba(0, 0, 0, 0)');
		const dragTile = eventType => testPage.inDial(type => document.querySelector('table.qd-grid a.is-bookmark').dispatchEvent(new DragEvent(type, { dataTransfer: new DataTransfer(), bubbles: true, cancelable: true })), eventType);
		const lineColors = [(await gridLines()).first.color];
		await dragTile('dragstart'); lineColors.push((await gridLines()).first.color);
		await dragTile('dragend'); lineColors.push((await gridLines()).first.color);
		testPage.check('"While dragging": the lines show from the start of a drag to its end', testPage.same(lineColors, ['rgba(0, 0, 0, 0)', 'rgb(255, 0, 0)', 'rgba(0, 0, 0, 0)']), lineColors);
		await changeSettings(testPage, { grid: { lines: { show: GridLines.never } } });
		await waitForLines(false);
		testPage.check('"Never" takes the lines away again', (await gridLines()).first === null);
	}
};
