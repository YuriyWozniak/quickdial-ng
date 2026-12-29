// The dial page (dial.html, js/dial.js, js/grid.js) when it can't draw everything at once, and its keyboard and
// window handling: pictures that are in storage only (after a restart), a dial that reaches the background page
// only through messages (mockState.messagesOnly, as in a private window or in Chrome) and reads storage itself, Page Up, Enter on a tile and its focus ring, a resized
// window, tiles that open in a new tab, and drags that must be refused.
// The everyday paths (pictures in memory, Page Down, the wheel, drag and drop) are in dial.js.
//
// Starts from: the standard bookmarks (lib/fixtures.js) with every tile holding a picture (makeVersion4), and the
// background page restarted, so no picture is in memory.
// The steps build on each other:
//   1. pictures loaded from storage; late pictures for a tile that shows something else by now; a picture lost from
//      storage made again, and one that doesn't come asked for once per address (Refresh's screenshot stood in for)
//   2. messages only: tiles and pictures are read from storage for the first drawing; a changed colour and a changed
//      picture arrive through messages; data of another version, and a tile without a picture, are the background page's to answer
//   3. keyboard and window: the grid set to 1 row of 3 cells (3 pages), then 2 rows of 4 (1 page)
//   4. bookmarks set to open in a new tab; the folder "Folder" (f1) for the refused drags
'use strict';
const { freshProfile, makeVersion4, changeSettings } = require('../lib/fixtures');

// Values of settings that are a choice from a list (QDCommon.OpenIn, QDThemes.ClickEffect)
const OpenIn = { newTab: 1 }, ClickEffect = { none: 0, pulseRing: 5 };
// A picture's data URL longer than this is one of the large test screenshots, shorter the small new one
const LARGE_PICTURE = 1000;
// The dial's frame is 1200 pixels wide (index.html); narrowed to this, the cells get smaller
const NARROW_FRAME = 600;
const BOOKMARK_IDS = ['b1', 'b2', 'b3', 'b4', 'b5', 'b6'];
// A theme accent, and how the browser writes it back: the ring around a tile reached with Tab
const FOCUS_ACCENT = '#c2185b', FOCUS_ACCENT_RGB = 'rgb(194, 24, 91)';

// Waits until the six bookmark tiles show their WebP pictures
const picturesShown = testPage => testPage.waitFor('the pictures', () => [...frameWindow('dial').document.querySelectorAll('table.qd-grid a.is-bookmark')]
	.filter(link => link.firstChild.style.backgroundImage.includes('data:image/webp')).length === 6);
// What the pages asked the background page since mockState.asked was emptied: the commands' names
const askedSince = testPage => testPage.inHost(() => {
	const Commands = backgroundPage().QDCommon.Commands;
	return mockState.asked.map(asked => Object.keys(Commands).find(name => Commands[name] === asked));
});
// A tile's title given just before the dial opens
const LATE_TITLE = 'Renamed late';
// Where a tile's picture comes from (QDCommon.ImageSource): the site's icon, or a file of the user's
const SITE_ICON = 1, OWN_FILE = 3;
// How many of the bookmark tiles' pictures the background page holds in memory
const picturesInMemory = testPage => testPage.inHost(ids => ids.filter(id => backgroundPage().app.Images.cached(id)).length, BOOKMARK_IDS);
// [page, last page, then the titles on the page ('-' for an empty cell)]
const currentPage = testPage => testPage.inDial(() => [dialGrid.page, dialGrid.maxPage, ...[...document.querySelectorAll('table.qd-grid a')].map(link => link.className === 'is-empty' ? '-' : link.lastChild.innerText)]);
// The tiles of the pictures the dial asks for: one whose picture is lost from storage, one whose picture isn't made;
// that one's address, and another one for it
const LOST_TILE = 'b3', UNMADE_TILE = 'b4', UNMADE_ADDRESS = 'https://site4.example/', MOVED_ADDRESS = 'https://moved.example/';
// The size of the stand-in screenshots (pixels)
const SCREENSHOT_SIZE = 40;
// Refresh's screenshots answer at once with a small picture and the tile's own title; counted in qdScreenshots,
// the real one kept in qdFromFrame
const standInScreenshots = testPage => testPage.inHost(size => {
	const page = backgroundPage(), app = page.app, canvas = page.document.createElement('canvas');
	canvas.width = size; canvas.height = size;
	const picture = canvas.toDataURL('image/webp');
	page.qdScreenshots = 0;
	page.qdFromFrame = app.SiteInfos.fromFrame;
	app.SiteInfos.fromFrame = url => {
		page.qdScreenshots++;
		return Promise.resolve({ url, title: app.rootFolder.children.find(child => child.url === url).title, picture });
	};
}, SCREENSHOT_SIZE);
// Redraws that would each ask again for a picture the dial still lacks, had it not asked already
const REDRAW_ROUNDS = 2;
// Has the dial drawn REDRAW_ROUNDS times more, and the background page settle after each
const redrawnAgain = async testPage => {
	for (let round = 0; round < REDRAW_ROUNDS; round++) {
		const drawnBefore = await testPage.inDial(() => (window.qdDraws = (window.qdDraws || 0)));
		await testPage.inDial(() => { if (!window.qdCounting) { window.qdCounting = true; const draw = dialPage.draw; dialPage.draw = () => { window.qdDraws++; draw(); }; } });
		await testPage.inHost(() => backgroundPage().app.tilesChanged());
		await testPage.waitFor('the dial drawn again', count => frameWindow('dial').qdDraws > count, drawnBefore);
		await testPage.idle();
	}
};
const pressKey = (testPage, type, key, repeat = false) => testPage.inDial(([eventType, eventKey, isRepeat]) => window.dispatchEvent(new KeyboardEvent(eventType, { key: eventKey, repeat: isRepeat })), [type, key, repeat]);

module.exports = {
	title: 'Dial: pictures from storage, messages only, Page Up, Enter, resize, new tab, Back, refused drags',
	async run(testPage) {
		await freshProfile(testPage);
		await makeVersion4(testPage);
		await testPage.loadBg(); // moves the pictures to their own keys
		await testPage.loadBg(); // a restart: the pictures are in storage only

		// ----- pictures loaded from storage -----
		const inMemoryAtStart = await picturesInMemory(testPage);
		testPage.check('after a restart no tile picture is in memory', inMemoryAtStart === 0, inMemoryAtStart);
		await testPage.loadDial();
		await picturesShown(testPage);
		const loaded = { shown: await testPage.inDial(() => [...document.querySelectorAll('table.qd-grid a.is-bookmark')].map(link => link._imageId)), inMemory: await picturesInMemory(testPage) };
		testPage.check('the dial loads its tiles\' pictures from storage, and they stay in memory', testPage.same(loaded.shown, BOOKMARK_IDS) && loaded.inMemory === 6, loaded);
		const latePictures = await testPage.inDial(() => {
			const links = document.querySelectorAll('table.qd-grid a.is-bookmark'), shownBefore = [links[1], links[2]].map(link => link.firstChild.style.backgroundImage);
			// Site 1's picture arrives for the cell that shows Site 2 by now; none arrives for Site 3
			dialGrid.showImages([{ link: links[1], tile: links[0].tile }, { link: links[2], tile: links[2].tile }], { [links[0].tile.id]: 'data:image/webp;base64,AAAA' });
			return [links[1], links[2]].map((link, index) => link.firstChild.style.backgroundImage === shownBefore[index]);
		});
		testPage.check('a late picture for a tile that shows another bookmark by now, or no picture at all, changes nothing', testPage.same(latePictures, [true, true]), latePictures);

		// ----- a tile whose picture is being made keeps its spinner when the dial is drawn again -----
		const setLoading = isLoading => testPage.inHost(loading => {
			const { app, QDCommon: { ImageMode } } = backgroundPage(), tile = app.Tiles.getTileById('b2');
			if (loading) Object.assign(tile, { __isLoading: true, imageMode: ImageMode.cover }); // A fit of its own must not stretch the spinner
			else { delete tile.__isLoading; delete tile.imageMode; }
			app.tilesChanged();
		}, isLoading);
		await setLoading(true);
		await testPage.waitFor('the dial to be drawn again', () => frameWindow('dial').document.querySelectorAll('table.qd-grid a.is-loading').length === 1);
		const whileLoading = await testPage.inDial(() => [...document.querySelectorAll('table.qd-grid a')].slice(0, 3)
			.map(link => [link.className, link.firstChild.style.backgroundImage.includes('loading.svg'), getComputedStyle(link.firstChild).backgroundSize]));
		testPage.check('a tile whose picture is being made keeps its spinner (at its own size) when the dial is drawn again; the others show their pictures',
			testPage.same(whileLoading, [['is-bookmark', false, '100% 100%'], ['is-bookmark is-loading', true, 'auto'], ['is-bookmark', false, '100% 100%']]), whileLoading);
		await setLoading(false);
		await picturesShown(testPage);
		testPage.check('...and its picture once it is made', true);

		// ----- icons and the user's own pictures keep their shape: the room for pictures is wider than they are -----
		const setSource = source => testPage.inHost(imageSource => {
			const tile = backgroundPage().app.Tiles.getTileById('b2');
			if (imageSource == null) delete tile.imageSource; else tile.imageSource = imageSource;
			backgroundPage().app.tilesChanged();
		}, source);
		const sizesShown = () => testPage.inDial(() => [...document.querySelectorAll('table.qd-grid a')].slice(0, 2).map(link => getComputedStyle(link.firstChild).backgroundSize));
		await setSource(SITE_ICON);
		await testPage.waitFor('the icon to be shown whole', () => frameWindow('dial').getComputedStyle(frameWindow('dial').document.querySelectorAll('table.qd-grid a')[1].firstChild).backgroundSize === 'contain');
		testPage.check('an icon is shown whole, in its own shape; a screenshot fills its tile', testPage.same(await sizesShown(), ['100% 100%', 'contain']), await sizesShown());
		await setSource(OWN_FILE);
		await testPage.waitFor('the own picture to cover the tile', () => frameWindow('dial').getComputedStyle(frameWindow('dial').document.querySelectorAll('table.qd-grid a')[1].firstChild).backgroundSize === 'cover');
		testPage.check('the user\'s own picture covers its tile, in its own shape', testPage.same(await sizesShown(), ['100% 100%', 'cover']), await sizesShown());
		await setSource(null);
		await testPage.waitFor('the picture to fill the tile again', () => frameWindow('dial').getComputedStyle(frameWindow('dial').document.querySelectorAll('table.qd-grid a')[1].firstChild).backgroundSize === '100% 100%');

		// ----- pictures the dial asks the background page to make: once per tile and address -----
		await standInScreenshots(testPage);
		await testPage.inHost(tileId => {
			const app = backgroundPage().app;
			app.Images._cache.delete(tileId);
			delete mockState.storage[app.Images.storageKey(tileId)];
			app.tilesChanged();
		}, LOST_TILE);
		await testPage.waitFor('the lost picture made again', tileId => backgroundPage().qdScreenshots === 1 && !!mockState.storage[backgroundPage().app.Images.storageKey(tileId)], LOST_TILE);
		await picturesShown(testPage);
		testPage.check('a picture marked as stored that storage doesn\'t have is made again, and shown', true);
		const askedForPictures = () => testPage.inHost(() => [backgroundPage().qdScreenshots, backgroundPage().qdRefreshes]);
		await testPage.inHost(tileId => {
			const page = backgroundPage(), app = page.app, tile = app.Tiles.getTileById(tileId);
			page.qdRefreshes = 0;
			page.qdRefresh = app.TilePictures.refresh;
			// A background page that makes no picture and doesn't mark the tile as having none: each answer redraws the dial
			app.TilePictures.refresh = () => { page.qdRefreshes++; return Promise.resolve(null); };
			return app.Images.setTileImage(tile, null).then(() => app.tilesChanged());
		}, UNMADE_TILE);
		await testPage.waitFor('the dial to ask for the picture', () => backgroundPage().qdRefreshes >= 1);
		await redrawnAgain(testPage);
		const askedOnce = await askedForPictures();
		await testPage.inHost(([tileId, address]) => { backgroundPage().app.Tiles.getTileById(tileId).url = address; backgroundPage().app.tilesChanged(); }, [UNMADE_TILE, MOVED_ADDRESS]);
		await redrawnAgain(testPage);
		const askedForNewAddress = await askedForPictures();
		testPage.check('a picture that doesn\'t come is asked for once per tile and address, not on every redraw', testPage.same(askedOnce, [1, 1]) && testPage.same(askedForNewAddress, [1, 2]),
			{ askedOnce, askedForNewAddress });
		await testPage.inHost(([tileId, address]) => {
			const page = backgroundPage(), app = page.app, tile = app.Tiles.getTileById(tileId);
			tile.url = address;
			app.TilePictures.refresh = page.qdRefresh;
			return app.TilePictures.refresh(tile).then(() => { app.SiteInfos.fromFrame = page.qdFromFrame; app.tilesChanged(); });
		}, [UNMADE_TILE, UNMADE_ADDRESS]);
		await picturesShown(testPage);

		// ----- messages only: the background page's window can't be reached -----
		// Opens the dial, waits for its pictures, and answers what it asked the background page (the commands' names)
		const dialAsked = async () => {
			await testPage.inHost(() => { mockState.asked = []; });
			await testPage.loadDial();
			await picturesShown(testPage);
			return askedSince(testPage);
		};
		await testPage.inHost(() => { mockState.messagesOnly = true; return backgroundPage().app.Store.save(); }); // stored: the tiles as the steps above left them
		const firstAsked = await dialAsked();
		const fromStorage = await testPage.inDial(() => ({ direct: !!dialPage.bg, title: document.title, tiles: [...document.querySelectorAll('table.qd-grid a:not(.is-empty)')].map(link => link.lastChild.innerText) }));
		testPage.check('out of the background page\'s reach the dial reads its tiles and their pictures from storage, and asks the background page nothing', !fromStorage.direct
			&& fromStorage.title === 'Quick Dial' && testPage.same(fromStorage.tiles, ['Site 1', 'Site 2', 'Site 3', 'Site 4', 'Site 5', 'Site 6', 'Folder']) && firstAsked.length === 0, { fromStorage, firstAsked });
		await testPage.inHost(() => { mockState.asked = []; });
		await changeSettings(testPage, { backgroundColor: '#123456' });
		await testPage.waitFor('the new colour', () => frameWindow('dial').getComputedStyle(frameWindow('dial').document.body).backgroundColor === 'rgb(18, 52, 86)');
		await picturesShown(testPage);
		const askedAfterChange = await askedSince(testPage);
		testPage.check('from a change on, settings and tiles are the background page\'s answers', ['getSettings', 'getFolder'].every(command => askedAfterChange.includes(command)), askedAfterChange);
		await testPage.inHost(() => {
			const app = backgroundPage().app, canvas = document.createElement('canvas');
			canvas.width = 40; canvas.height = 30;
			return app.Images.setTileImage(app.rootFolder.children[0], canvas.toDataURL('image/webp')).then(() => app.tilesChanged());
		});
		const newPictureSize = await testPage.waitFor('the new picture', maxSize => { const size = frameWindow('dial').document.querySelector('table.qd-grid a').firstChild.style.backgroundImage.length; return size > 0 && size < maxSize && size; }, LARGE_PICTURE);
		testPage.check('...and follows a changed setting and a changed picture', newPictureSize > 0, newPictureSize);
		await testPage.idle(); // the settings are stored
		const writtenBy = await testPage.inHost(() => { const version = mockState.storage.writtenBy; mockState.storage.writtenBy = '0.0.0-older'; return version; });
		const askedForOlderData = await dialAsked();
		testPage.check('data written by another version of Quick Dial NG is left to the background page', ['getSettings', 'getFolder'].every(command => askedForOlderData.includes(command)), askedForOlderData);
		// A tile that got its picture a moment ago: storage doesn't say so yet
		const storedPicture = await testPage.inHost(version => { mockState.storage.writtenBy = version; const tile = mockState.storage.node.children[0], mark = tile.image; delete tile.image; return mark; }, writtenBy);
		const askedForBehindTile = await dialAsked();
		testPage.check('a stored tile without a picture: the background page is asked for the tiles, not told to make a picture it has', storedPicture === '1'
			&& askedForBehindTile.includes('getFolder') && !askedForBehindTile.includes('refreshTile') && !askedForBehindTile.includes('getSettings'), askedForBehindTile);
		// A tile renamed a moment before the dial opens: stored only after the dial has read, its notice sent before the dial listened
		await testPage.inHost(title => { mockState.storage.node.children[0].image = '1'; backgroundPage().app.rootFolder.children[1].title = title; }, LATE_TITLE);
		const askedBeforeWrite = await dialAsked();
		const titleBeforeWrite = await testPage.inDial(() => document.querySelectorAll('table.qd-grid a')[1].lastChild.innerText);
		await testPage.inHost(() => backgroundPage().app.Store.save());
		await testPage.waitFor('the late title', title => frameWindow('dial').document.querySelectorAll('table.qd-grid a')[1].lastChild.innerText === title, LATE_TITLE);
		testPage.check('a change stored only after the dial has read reaches it when it is stored', titleBeforeWrite === 'Site 2' && askedBeforeWrite.length === 0, { titleBeforeWrite, askedBeforeWrite });
		await testPage.inHost(() => { backgroundPage().app.rootFolder.children[1].title = 'Site 2'; mockState.messagesOnly = false; return backgroundPage().app.Store.save(); });

		// ----- keyboard and window -----
		await testPage.loadDial();
		await changeSettings(testPage, { grid: { rows: 1, columns: 3, cells: { clickEffect: ClickEffect.pulseRing } } });
		await testPage.waitFor('the 3-cell grid', () => frameWindow('dial').document.querySelectorAll('table.qd-grid td').length === 3);
		await pressKey(testPage, 'keyup', 'PageDown');
		await pressKey(testPage, 'keyup', 'PageDown');
		const pagesSeen = [await currentPage(testPage)];
		await pressKey(testPage, 'keyup', 'PageUp'); pagesSeen.push(await currentPage(testPage));
		await pressKey(testPage, 'keyup', 'PageUp'); pagesSeen.push(await currentPage(testPage));
		await pressKey(testPage, 'keyup', 'PageUp'); pagesSeen.push(await currentPage(testPage));
		testPage.check('Page Up turns back, and stops at the first page', testPage.same(pagesSeen, [[3, 3, 'Folder', '-', '-'], [2, 3, 'Site 4', 'Site 5', 'Site 6'],
			[1, 3, 'Site 1', 'Site 2', 'Site 3'], [1, 3, 'Site 1', 'Site 2', 'Site 3']]), pagesSeen);
		// Enter on the focused tile; whether the tile then plays the click effect
		const enterOnTile = repeat => testPage.inDial(isRepeat => {
			const link = document.querySelector('table.qd-grid a.is-bookmark');
			link.focus();
			window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', repeat: isRepeat }));
			const playing = link.classList.contains('is-clicked');
			link.classList.remove('is-clicked');
			link.blur();
			return playing;
		}, repeat);
		const effectOnEnter = [await enterOnTile(false), await enterOnTile(true)];
		await pressKey(testPage, 'keydown', 'Enter'); // no tile has the focus
		testPage.check('Enter on a tile plays the click effect once, not while the key is held', testPage.same(effectOnEnter, [true, false]), effectOnEnter);
		// A tile reached with Tab: the hover look, and a ring in the theme's accent (the system's selection colour without one)
		const focusLook = () => testPage.inDial(() => {
			const selector = rule => (rule.selectorText || '').replace(/\s*>\s*/g, '>'); // the browser writes "td > a"
			const rules = [...dialGrid.styleElement.sheet.cssRules];
			const outline = rules.find(rule => selector(rule) === dialGrid.TILE + ':focus-visible');
			return [rules.some(rule => selector(rule) === dialGrid.TILE_ACTIVE), outline ? outline.style.outlineColor.toLowerCase() : null];
		});
		const focusWithoutAccent = await focusLook();
		await changeSettings(testPage, { accentColor: FOCUS_ACCENT });
		await testPage.waitFor('the accent ring', expected => [...frameWindow('dial').dialGrid.styleElement.sheet.cssRules].some(rule => rule.style && rule.style.outlineColor === expected), FOCUS_ACCENT_RGB);
		const focusWithAccent = await focusLook();
		await changeSettings(testPage, { accentColor: null });
		testPage.check('a tile reached with Tab gets the hover look and an accent ring',
			testPage.same([focusWithoutAccent, focusWithAccent], [[true, 'highlight'], [true, FOCUS_ACCENT_RGB]]), [focusWithoutAccent, focusWithAccent]);
		const cellWidth = () => testPage.inDial(() => parseFloat(dialGrid.layoutRules.cell.width));
		const widthBefore = await cellWidth();
		await testPage.inHost(width => { document.getElementById('dial').style.width = width + 'px'; }, NARROW_FRAME);
		const widthNarrow = await testPage.waitFor('the cells to follow the window', before => { const width = parseFloat(frameWindow('dial').dialGrid.layoutRules.cell.width); return width < before && width; }, widthBefore);
		testPage.check('a resized window gets cells that fit it', widthNarrow > 0 && widthNarrow <= NARROW_FRAME / 3, [widthBefore, widthNarrow]);
		await pressKey(testPage, 'keyup', 'PageDown');
		await pressKey(testPage, 'keyup', 'PageDown');
		await changeSettings(testPage, { grid: { rows: 2, columns: 4, cells: { clickEffect: ClickEffect.none } } });
		await testPage.waitFor('the 8-cell grid', () => frameWindow('dial').document.querySelectorAll('table.qd-grid td').length === 8);
		const pageInLargerGrid = (await currentPage(testPage)).slice(0, 4);
		testPage.check('a larger grid with fewer pages shows its last page instead of a page that is gone', testPage.same(pageInLargerGrid, [1, 1, 'Site 1', 'Site 2']), pageInLargerGrid);

		// ----- where tiles open -----
		const targets = () => testPage.inDial(() => ['a.is-bookmark', 'a.is-folder'].map(selector => document.querySelector('table.qd-grid ' + selector).getAttribute('target')));
		const targetsByDefault = await targets();
		await changeSettings(testPage, { grid: { openBookmarkMethod: OpenIn.newTab } });
		await testPage.waitFor('the dial to follow', () => frameWindow('dial').document.querySelector('table.qd-grid a.is-bookmark').target === '_blank');
		const targetsInNewTab = await targets();
		testPage.check('bookmarks set to open in a new tab do, folders still open in this one', testPage.same(targetsByDefault, [null, null]) && testPage.same(targetsInNewTab, ['_blank', null]), [targetsByDefault, targetsInNewTab]);

		// ----- a folder: drags that are refused (Back itself is in dial.js) -----
		await testPage.loadDial('?path=%2FFolder');
		// Whether a drag can start at a cell (Back: 0, Site 7: 1, an empty cell: 2)
		const dragStarts = await testPage.inDial(() => [0, 1, 2].map(cellIndex => {
			const link = document.querySelectorAll('table.qd-grid td')[cellIndex].firstChild;
			return link.dispatchEvent(new DragEvent('dragstart', { dataTransfer: new DataTransfer(), bubbles: true, cancelable: true }));
		}));
		testPage.check('only a tile can be dragged: not Back, not an empty cell', testPage.same(dragStarts, [false, true, false]), dragStarts);
		const foreignDrop = await testPage.inDial(() => {
			const dataTransfer = { getData: () => 'some text dragged from a web page', dropEffect: '' };
			dialPage._onDragOver({ target: document.querySelectorAll('table.qd-grid td')[2].firstChild, dataTransfer, preventDefault() {} });
			return dataTransfer.dropEffect;
		});
		testPage.check('something else dragged over the grid (text) is refused', foreignDrop === 'none', foreignDrop);
	}
};
