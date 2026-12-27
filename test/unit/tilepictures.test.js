// app.TilePictures (js/background/tilepictures.js): how a tile gets its title and picture from its site. Refresh and
// Capture page one at a time per tile; where a tile's picture comes from (a screenshot, the site's icon, a letter tile
// or the user's own picture) and what Refresh, Capture page and Use site icon do with each; Properties' changes of the
// address and the picture (app.GridNodes.updateNode); the picture new tiles get, and Apply to tiles. SiteIcons and the
// screenshots are stood in for.
// Related: the tree these tiles are in is gridnodes.test.js; the same through the pages, integration/siteinfos.js and siteicons.js.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { plain, settle } = require('./load');
const { EMPTY_CELL, setup, sync, bookmark, bookmarkFolder, WEBP_PICTURE } = require('./tiles');

// Refresh with a stand-in for the download: fromFrame() waits until the test calls finish(infos)
const pendingDownload = sandbox => {
	const download = { calls: 0, finish: null };
	sandbox.app.SiteInfos.fromFrame = () => { download.calls++; return new Promise(resolve => { download.finish = resolve; }); };
	return download;
};

test('refresh and capture: one at a time per tile; asked again meanwhile, the one under way answers', async () => {
	const sandbox = await setup([bookmark('a'), bookmarkFolder('f', 'F')]);
	await sync(sandbox);
	const { TilePictures } = sandbox.app, tile = sandbox.app.node.children[0], download = pendingDownload(sandbox);
	const first = TilePictures.refresh(tile);
	assert.equal(tile.__isLoading, true);
	assert.equal(TilePictures.refresh(tile), first);
	assert.equal(TilePictures.capturePage(tile), first);
	await settle();
	assert.equal(download.calls, 1, 'downloaded once');
	download.finish({ url: tile.url, title: 'Site A', screenshot: WEBP_PICTURE });
	assert.equal((await first).title, 'Site A');
	assert.equal(tile.title, 'Site A');
	assert.equal(tile.image, '1');
	assert.ok(!('__isLoading' in tile), 'done: not loading any more');
	const next = TilePictures.refresh(tile);
	assert.notEqual(next, first, 'a new request once done');
	await settle();
	download.finish(null);
	assert.equal(await next, null, 'a failed download resolves with null');
	assert.equal(tile.image, '0', 'and marks the tile as having no picture');
	assert.deepEqual(plain(await TilePictures.refresh(sandbox.app.node.children[1])), { title: 'F' }, 'a folder: its picture is cleared');
	assert.equal(await TilePictures.refresh({ ...EMPTY_CELL }), null, 'an empty cell: nothing to load');
});

test('a tile deleted while its picture is made leaves no picture behind in storage', async () => {
	const sandbox = await setup([bookmark('a'), bookmark('b')]);
	await sync(sandbox);
	const { GridNodes, TilePictures } = sandbox.app, tile = sandbox.app.node.children[0], download = pendingDownload(sandbox);
	const refreshed = TilePictures.refresh(tile);
	await settle();
	GridNodes.deleteNode(sandbox.app.node, 'a');
	download.finish({ url: tile.url, title: 'Late', screenshot: WEBP_PICTURE });
	await refreshed;
	await settle();
	assert.ok(!('img_a' in sandbox.browser.store), 'nothing stored for the deleted tile');
});

test('updateNode: a new address goes to the bookmark first; the tile takes it once Firefox has, then gets the site\'s title', async () => {
	const sandbox = await setup([bookmark('a')]);
	await sync(sandbox);
	const tile = sandbox.app.node.children[0], download = pendingDownload(sandbox);
	const bookmarkUpdates = () => plain(sandbox.browser.calls.filter(call => call[0] === 'update'));
	let done = false, loadingWhenTaken = null;
	const updated = sandbox.app.GridNodes.updateNode(tile, { url: 'https://moved.example/' }, () => { loadingWhenTaken = tile.__isLoading; }).then(() => { done = true; });
	assert.equal(tile.url, 'https://a.example/', 'not before the bookmark has it');
	await settle();
	assert.deepEqual(bookmarkUpdates()[0], ['update', 'a', { title: 'A', url: 'https://moved.example/' }]);
	assert.equal(tile.url, 'https://moved.example/');
	assert.equal(loadingWhenTaken, true, 'the pages are told once the tile is loading');
	assert.equal(done, false, 'waits for the refresh');
	download.finish({ url: tile.url, title: 'Moved', screenshot: WEBP_PICTURE });
	await updated;
	assert.deepEqual(bookmarkUpdates().pop(), ['update', 'a', { title: 'Moved' }], 'the site\'s title; the address is the bookmark\'s already');
	sandbox.browser.calls.length = 0;
	await sandbox.app.GridNodes.updateNode(tile, { title: 'Renamed' });
	assert.equal(download.calls, 1, 'the same address: no refresh');
	assert.deepEqual(bookmarkUpdates(), [['update', 'a', { title: 'Renamed' }]]);
});

test('updateNode: an address without a scheme gets https://; one Firefox refuses, or one a tile can\'t have, leaves the tile and its picture as they were', async () => {
	const sandbox = await setup([bookmark('a')]);
	await sync(sandbox);
	const { GridNodes, Images } = sandbox.app, tile = sandbox.app.node.children[0], download = pendingDownload(sandbox);
	await Images.setNodeImage(tile, WEBP_PICTURE);
	const bookmarkUpdates = () => plain(sandbox.browser.calls.filter(call => call[0] === 'update'));
	const acceptingUpdate = sandbox.browser.bookmarks.update; // Firefox refuses an address it can't keep
	sandbox.browser.bookmarks.update = (id, changes) => changes.url && changes.url.includes('refused') ? Promise.reject(new Error('Invalid URL')) : acceptingUpdate(id, changes);
	const unchanged = () => [tile.url, tile.image, download.calls];
	await GridNodes.updateNode(tile, { title: 'Mine', url: 'javascript:alert(1)' });
	assert.deepEqual(unchanged(), ['https://a.example/', '1', 0], 'a script address is left out');
	assert.deepEqual(bookmarkUpdates(), [['update', 'a', { title: 'Mine' }]], 'the rest is saved');
	await GridNodes.updateNode(tile, { url: 'https://refused.example/' });
	assert.deepEqual(unchanged(), ['https://a.example/', '1', 0], 'refused by Firefox: the old address and picture stay');
	const moved = GridNodes.updateNode(tile, { url: 'example.com' });
	await settle();
	assert.equal(tile.url, 'https://example.com');
	download.finish({ url: tile.url, title: 'Example', screenshot: WEBP_PICTURE });
	await moved;
	assert.equal(tile.image, '1');
	assert.deepEqual(bookmarkUpdates().pop(), ['update', 'a', { title: 'Example' }]);
});

// ----- where a tile's picture comes from (node.imageSource): Refresh makes the same kind again -----
// The picture sources (QDCommon.ImageSource); `page` is never stored
const ImageSource = { page: 0, siteIcon: 1, letter: 2, file: 3, icon: 4 };
// Pictures that stand for a site's icon and a letter tile
const ICON_PICTURE = 'data:image/webp;base64,SUNPTg==', LETTER_PICTURE = 'data:image/webp;base64,TEVUVA==';
// A picture the user keeps ("Keep this picture"), told apart from every picture the stand-ins make
const KEPT_PICTURE = 'data:image/webp;base64,S0VQVA==';
const SITE_ICONS = { title: 'Site A', icons: [{ picture: ICON_PICTURE, width: 180, height: 180, isVector: false }] };
const NO_ICONS = { title: null, icons: [] };
// Stand-ins for SiteIcons: find() answers with `found`, letter() with LETTER_PICTURE; the calls are counted, and those
// of find() that ask for every icon drawn (a tile takes only the best one)
const fakeSiteIcons = (sandbox, found) => {
	const calls = { find: 0, allIcons: 0, letter: 0 };
	sandbox.app.SiteIcons.find = (url, onlyBest) => {
		calls.find++;
		if (onlyBest !== true) calls.allIcons++;
		return Promise.resolve(found);
	};
	sandbox.app.SiteIcons.letter = () => { calls.letter++; return LETTER_PICTURE; };
	return calls;
};
// A stand-in for Capture page's screenshot: answers with `infos` (null: it failed); the calls are counted
const fakeCapture = (sandbox, infos) => {
	const capture = { calls: 0 };
	sandbox.app.SiteInfos.fromNewTab = () => { capture.calls++; return Promise.resolve(infos); };
	return capture;
};
// The picture stored for a tile
const storedPicture = (sandbox, tile) => sandbox.app.Images._cache.get(tile.id);

test('Use site icon: the best icon and the page\'s title; Refresh then makes an icon again, not a screenshot', async () => {
	const sandbox = await setup([bookmark('a')]);
	await sync(sandbox);
	const { TilePictures } = sandbox.app, tile = sandbox.app.node.children[0];
	const calls = fakeSiteIcons(sandbox, SITE_ICONS), download = pendingDownload(sandbox);
	const infos = await TilePictures.useSiteIcon(tile);
	assert.equal(infos.screenshot, ICON_PICTURE);
	assert.equal(tile.imageSource, ImageSource.siteIcon);
	assert.equal(tile.title, 'Site A');
	assert.equal(storedPicture(sandbox, tile), ICON_PICTURE);
	await TilePictures.refresh(tile);
	assert.equal(calls.find, 2, 'Refresh looks for the icons again');
	assert.equal(calls.allIcons, 0, 'only the best one drawn');
	assert.equal(download.calls, 0, 'no screenshot');
	assert.equal(tile.imageSource, ImageSource.siteIcon);
	assert.equal(await TilePictures.useSiteIcon(sandbox.app.node), null, 'a folder has no site icon');
});

test('a site icon tile keeps its icon when the site has none or can\'t be reached; asked for anew, it gets a letter tile', async () => {
	const sandbox = await setup([bookmark('a')]);
	await sync(sandbox);
	const { TilePictures } = sandbox.app, tile = sandbox.app.node.children[0];
	fakeSiteIcons(sandbox, SITE_ICONS);
	await TilePictures.useSiteIcon(tile);
	const calls = fakeSiteIcons(sandbox, NO_ICONS);
	await TilePictures.refresh(tile);
	assert.equal(storedPicture(sandbox, tile), ICON_PICTURE, 'the icon stays');
	assert.equal(tile.title, 'Site A', 'and so does the title');
	assert.equal(calls.letter, 0);
	await TilePictures.useSiteIcon(tile);
	assert.equal(storedPicture(sandbox, tile), LETTER_PICTURE, 'asked for again: a letter tile');
	assert.equal(tile.imageSource, ImageSource.siteIcon, 'still a site icon tile: Refresh looks for an icon again');
});

test('Refresh draws a letter tile again and keeps the user\'s own picture; a kept picture is left alone', async () => {
	const sandbox = await setup([bookmark('a'), bookmark('b'), bookmark('c')]);
	await sync(sandbox);
	const { GridNodes, TilePictures } = sandbox.app, [letterTile, fileTile, keptTile] = sandbox.app.node.children;
	const calls = fakeSiteIcons(sandbox, SITE_ICONS), download = pendingDownload(sandbox);
	await GridNodes.updateNode(letterTile, { image: WEBP_PICTURE, imageSource: ImageSource.letter });
	await TilePictures.refresh(letterTile);
	assert.equal(calls.letter, 1);
	assert.equal(storedPicture(sandbox, letterTile), LETTER_PICTURE);
	await GridNodes.updateNode(fileTile, { image: WEBP_PICTURE, imageSource: ImageSource.file });
	await TilePictures.refresh(fileTile);
	assert.equal(storedPicture(sandbox, fileTile), WEBP_PICTURE, 'the user\'s picture is kept');
	assert.equal(fileTile.title, 'Site A', 'the title still comes from the page');
	assert.equal(download.calls, 0, 'no screenshot for either');
	await GridNodes.updateNode(keptTile, { image: KEPT_PICTURE, imageLocked: true });
	await TilePictures.useSiteIcon(keptTile);
	assert.equal(keptTile.imageSource, undefined, 'Use site icon leaves a kept picture alone');
	assert.equal(storedPicture(sandbox, keptTile), KEPT_PICTURE);
});

test('a tile whose own picture went with its old address gets a screenshot again', async () => {
	const sandbox = await setup([bookmark('a')]);
	await sync(sandbox);
	const { GridNodes, TilePictures } = sandbox.app, tile = sandbox.app.node.children[0];
	await GridNodes.updateNode(tile, { image: WEBP_PICTURE, imageSource: ImageSource.file });
	sandbox.browser.bookmarks.find('a').url = 'https://elsewhere.example/';
	await sync(sandbox);
	assert.equal(tile.image, undefined, 'the picture went with the address');
	const download = pendingDownload(sandbox);
	const refreshed = TilePictures.refresh(tile);
	await settle();
	assert.equal(download.calls, 1, 'downloaded for a screenshot');
	download.finish({ url: tile.url, title: 'Elsewhere', screenshot: WEBP_PICTURE });
	await refreshed;
	assert.equal(tile.imageSource, undefined, 'a screenshot now');
});

test('Capture page replaces an icon with a screenshot; a failed capture leaves the icon', async () => {
	const sandbox = await setup([bookmark('a')]);
	await sync(sandbox);
	const { TilePictures } = sandbox.app, tile = sandbox.app.node.children[0];
	fakeSiteIcons(sandbox, SITE_ICONS);
	await TilePictures.useSiteIcon(tile);
	fakeCapture(sandbox, null);
	await TilePictures.capturePage(tile);
	assert.equal(tile.image, '1');
	assert.equal(storedPicture(sandbox, tile), ICON_PICTURE, 'the icon stays');
	assert.equal(tile.imageSource, ImageSource.siteIcon);
	fakeCapture(sandbox, { url: tile.url, title: 'Shot', screenshot: WEBP_PICTURE });
	await TilePictures.capturePage(tile);
	assert.equal(storedPicture(sandbox, tile), WEBP_PICTURE);
	assert.equal(tile.imageSource, undefined, 'a screenshot now');
});

test('updateNode saves the picture\'s source with it (Page is not stored), and captures the page when asked', async () => {
	const sandbox = await setup([bookmark('a')]);
	await sync(sandbox);
	const { GridNodes } = sandbox.app, tile = sandbox.app.node.children[0];
	await GridNodes.updateNode(tile, { image: ICON_PICTURE, imageSource: ImageSource.siteIcon });
	assert.equal(tile.imageSource, ImageSource.siteIcon);
	await GridNodes.updateNode(tile, { title: 'Renamed' });
	assert.equal(tile.imageSource, ImageSource.siteIcon, 'left out: kept');
	assert.equal(tile.image, '1', 'and so is the picture');
	assert.equal(storedPicture(sandbox, tile), ICON_PICTURE);
	await GridNodes.updateNode(tile, { imageLocked: false });
	assert.equal(storedPicture(sandbox, tile), ICON_PICTURE, 'also when only the lock is sent');
	const capture = fakeCapture(sandbox, { url: tile.url, title: 'Shot', screenshot: WEBP_PICTURE });
	await GridNodes.updateNode(tile, { image: ICON_PICTURE, imageSource: ImageSource.page, capturePage: true });
	assert.equal(capture.calls, 1, 'the page is captured once saved');
	assert.equal(tile.imageSource, undefined);
	assert.equal(storedPicture(sandbox, tile), WEBP_PICTURE);
});

// ----- the picture new tiles get (grid.newTilePicture), and Settings › Tiles › Apply to tiles -----
// The kinds of picture (QDCommon.TilePicture)
const TilePicture = { page: 0, siteIcon: 1, siteIconOrPage: 2 };
const SCREENSHOT = { url: 'https://a.example/', title: 'Shot', screenshot: WEBP_PICTURE };
// A stand-in for Refresh's screenshot that answers at once with SCREENSHOT; the calls are counted
const instantDownload = sandbox => {
	const download = { calls: 0 };
	sandbox.app.SiteInfos.fromFrame = () => { download.calls++; return Promise.resolve(SCREENSHOT); };
	return download;
};

test('new tiles get the picture chosen in Settings; Refresh of a tile with a screenshot takes a screenshot again', async () => {
	const sandbox = await setup([bookmark('a'), bookmark('b')]);
	await sync(sandbox);
	const { TilePictures } = sandbox.app, [iconTile, shotTile] = sandbox.app.node.children;
	const calls = fakeSiteIcons(sandbox, SITE_ICONS), download = instantDownload(sandbox);
	assert.equal(TilePictures.newTileKind(), TilePicture.page, 'a screenshot by default');
	await TilePictures.refresh(shotTile);
	assert.equal(download.calls, 1);
	sandbox.app.settings.grid.newTilePicture = TilePicture.siteIcon;
	await TilePictures.refresh(iconTile);
	assert.equal(iconTile.imageSource, ImageSource.siteIcon);
	assert.equal(storedPicture(sandbox, iconTile), ICON_PICTURE);
	assert.equal(iconTile.title, 'Site A');
	await TilePictures.refresh(shotTile);
	assert.equal(download.calls, 2, 'a tile with a screenshot keeps getting screenshots');
	assert.equal(calls.find, 1);
	assert.equal(shotTile.imageSource, undefined);
	sandbox.app.settings.grid.newTilePicture = 9;
	assert.equal(TilePictures.newTileKind(), TilePicture.page, 'a value it doesn\'t know: a screenshot');
});

test('a browser that can\'t draw a page (Chrome): new tiles get the site\'s icon whatever Settings say; Refresh leaves a captured picture and takes the title', async () => {
	const sandbox = await setup([bookmark('a'), bookmark('b')]);
	await sync(sandbox);
	const { app } = sandbox, { TilePictures } = app, [newTile, capturedTile] = app.node.children;
	const calls = fakeSiteIcons(sandbox, SITE_ICONS), download = instantDownload(sandbox);
	app.Platform.DRAWS_PAGES = false;
	app.settings.grid.newTilePicture = TilePicture.page;
	assert.equal(TilePictures.newTileKind(), TilePicture.siteIcon);
	await TilePictures.refresh(newTile);
	assert.deepEqual([newTile.imageSource, storedPicture(sandbox, newTile), newTile.title], [ImageSource.siteIcon, ICON_PICTURE, 'Site A']);
	await app.Images.setNodeImage(capturedTile, KEPT_PICTURE); // as Capture page leaves it: a picture without a source
	await TilePictures.refresh(capturedTile);
	assert.deepEqual([capturedTile.imageSource, storedPicture(sandbox, capturedTile), capturedTile.title], [undefined, KEPT_PICTURE, 'Site A']);
	assert.deepEqual([calls.find, download.calls], [2, 0], 'the site is asked for its icons and title; no page is downloaded to be drawn');
});

test('new tiles: the site\'s icon or a letter tile; the icon or a screenshot; a kept picture takes none', async () => {
	const sandbox = await setup([bookmark('a'), bookmark('b'), bookmark('c'), bookmark('d')]);
	await sync(sandbox);
	const { TilePictures } = sandbox.app, [letterTile, shotTile, iconTile, keptTile] = sandbox.app.node.children;
	const grid = sandbox.app.settings.grid, download = instantDownload(sandbox);
	fakeSiteIcons(sandbox, NO_ICONS);
	grid.newTilePicture = TilePicture.siteIcon;
	await TilePictures.refresh(letterTile);
	assert.equal(storedPicture(sandbox, letterTile), LETTER_PICTURE, 'no icon: a letter tile');
	assert.equal(letterTile.imageSource, ImageSource.siteIcon, 'Refresh looks for an icon again');
	grid.newTilePicture = TilePicture.siteIconOrPage;
	await TilePictures.refresh(shotTile);
	assert.equal(download.calls, 1, 'no icon: a screenshot');
	assert.equal(storedPicture(sandbox, shotTile), WEBP_PICTURE);
	assert.equal(shotTile.imageSource, undefined);
	fakeSiteIcons(sandbox, SITE_ICONS);
	await TilePictures.refresh(iconTile);
	assert.equal(storedPicture(sandbox, iconTile), ICON_PICTURE);
	await sandbox.app.GridNodes.updateNode(keptTile, { image: KEPT_PICTURE, imageLocked: true });
	await TilePictures.refresh(keptTile);
	assert.equal(keptTile.imageSource, undefined, 'a kept picture is not made into an icon');
	assert.equal(storedPicture(sandbox, keptTile), KEPT_PICTURE);
});

// ----- "Keep this picture" (imageLocked) and "Keep this title" (titleLocked) work apart -----
test('a lock with no picture to keep is no lock: the tile gets a picture once, keeps it from then on, or ends with none', async () => {
	const sandbox = await setup([bookmark('a'), bookmark('b')]);
	await sync(sandbox);
	const { TilePictures } = sandbox.app, [tile, failingTile] = sandbox.app.node.children;
	tile.imageLocked = true;
	const download = pendingDownload(sandbox);
	const refreshed = TilePictures.refresh(tile);
	await settle();
	download.finish({ url: tile.url, title: 'Site A', screenshot: KEPT_PICTURE });
	await refreshed;
	assert.deepEqual([tile.image, tile.imageLocked, storedPicture(sandbox, tile)], ['1', true, KEPT_PICTURE], 'a picture, and the lock keeps it');
	const refreshedAgain = TilePictures.refresh(tile);
	await settle();
	download.finish({ url: tile.url, title: 'Site A', screenshot: WEBP_PICTURE });
	await refreshedAgain;
	assert.equal(storedPicture(sandbox, tile), KEPT_PICTURE, 'kept from then on');
	failingTile.imageLocked = true;
	const failed = TilePictures.refresh(failingTile);
	await settle();
	download.finish(null);
	await failed;
	assert.equal(failingTile.image, '0', 'a picture that can\'t be made: none, so the dial doesn\'t ask again');
});

test('a kept picture still gets the title from the site (Refresh, Capture page, Use site icon), unless the title is locked too', async () => {
	const sandbox = await setup([bookmark('a'), bookmark('b')]);
	await sync(sandbox);
	const { GridNodes, TilePictures } = sandbox.app, [keptTile, bothLockedTile] = sandbox.app.node.children;
	await GridNodes.updateNode(keptTile, { image: KEPT_PICTURE, imageLocked: true });
	await GridNodes.updateNode(bothLockedTile, { title: 'Mine', image: KEPT_PICTURE, imageLocked: true, titleLocked: true });
	// Each way to the site gives the tile this title (and a picture that must not be taken)
	const titles = { refresh: 'From Refresh', capture: 'From Capture', siteIcon: 'From the icons' };
	const fromSite = async (title, action) => {
		sandbox.app.SiteInfos.fromFrame = url => Promise.resolve({ url, title, screenshot: WEBP_PICTURE });
		fakeCapture(sandbox, { url: keptTile.url, title, screenshot: WEBP_PICTURE });
		fakeSiteIcons(sandbox, { ...SITE_ICONS, title });
		const results = [];
		for (const tile of [keptTile, bothLockedTile]) {
			await action(tile);
			results.push([tile.title, storedPicture(sandbox, tile), tile.imageSource]);
		}
		return results;
	};
	assert.deepEqual(await fromSite(titles.refresh, TilePictures.refresh), [[titles.refresh, KEPT_PICTURE, undefined], ['Mine', KEPT_PICTURE, undefined]], 'Refresh');
	assert.deepEqual(await fromSite(titles.capture, TilePictures.capturePage), [[titles.capture, KEPT_PICTURE, undefined], ['Mine', KEPT_PICTURE, undefined]], 'Capture page');
	assert.deepEqual(await fromSite(titles.siteIcon, TilePictures.useSiteIcon), [[titles.siteIcon, KEPT_PICTURE, undefined], ['Mine', KEPT_PICTURE, undefined]], 'Use site icon');
	const bookmarkUpdate = plain(sandbox.browser.calls.filter(call => call[0] === 'update' && call[1] === 'a').pop());
	assert.equal(bookmarkUpdate[2].title, titles.siteIcon, 'the bookmark gets the new title too');
});

// ----- a picture marked as stored that storage doesn't have (TilePictures.remakeLost) -----
// Takes a tile's picture out of storage and memory, leaving its mark (image: '1')
const losePicture = (sandbox, tile) => {
	sandbox.app.Images._cache.delete(tile.id);
	delete sandbox.browser.store['img_' + tile.id];
};

test('a picture lost from storage is made again: a screenshot, the site icon again, the picture new tiles get for a user\'s own', async () => {
	const sandbox = await setup([bookmark('a'), bookmark('b'), bookmark('c'), bookmark('d')]);
	await sync(sandbox);
	const { GridNodes, TilePictures } = sandbox.app, [shotTile, iconTile, fileTile, keptTile] = sandbox.app.node.children;
	const download = instantDownload(sandbox);
	fakeSiteIcons(sandbox, SITE_ICONS);
	await TilePictures.refresh(shotTile);
	await TilePictures.useSiteIcon(iconTile);
	await GridNodes.updateNode(fileTile, { image: KEPT_PICTURE, imageSource: ImageSource.file });
	await GridNodes.updateNode(keptTile, { image: KEPT_PICTURE, imageLocked: true });
	assert.equal(await TilePictures.remakeLost(shotTile), null, 'still in storage: nothing to do');
	const shotsBefore = download.calls;
	for (const tile of [shotTile, iconTile, fileTile, keptTile]) losePicture(sandbox, tile);
	for (const tile of [shotTile, iconTile, fileTile, keptTile]) await TilePictures.remakeLost(tile);
	assert.deepEqual([shotTile, iconTile, fileTile, keptTile].map(tile => [tile.image, storedPicture(sandbox, tile), tile.imageSource]), [
		['1', WEBP_PICTURE, undefined], ['1', ICON_PICTURE, ImageSource.siteIcon], ['1', WEBP_PICTURE, undefined], ['1', WEBP_PICTURE, undefined]]);
	assert.equal(download.calls, shotsBefore + 3, 'screenshots for all but the icon');
	assert.equal(keptTile.imageLocked, true, 'the lock stays, and keeps the new picture');
	assert.equal(await TilePictures.remakeLost(sandbox.app.node), null, 'a folder: nothing to do');
});

test('Apply to tiles: icons for every tile in every folder but the user\'s own and kept pictures; screenshots back again', async () => {
	const sandbox = await setup([bookmark('a'), bookmark('b'), bookmark('c'), bookmarkFolder('f', 'F', [bookmark('d')])]);
	await sync(sandbox);
	const { GridNodes, TilePictures } = sandbox.app, [shotTile, fileTile, keptTile, folder] = sandbox.app.node.children, innerTile = folder.children[0];
	const download = instantDownload(sandbox);
	await TilePictures.refresh(shotTile);
	await GridNodes.updateNode(fileTile, { image: WEBP_PICTURE, imageSource: ImageSource.file });
	await TilePictures.refresh(keptTile);
	keptTile.imageLocked = true;
	const calls = fakeSiteIcons(sandbox, SITE_ICONS);
	let shown = 0;
	assert.equal(await TilePictures.applyToTiles(TilePicture.siteIcon, () => { shown++; }), 2, 'the screenshot tile and the one in the folder');
	assert.equal(shown, 2, 'the pages are told of the first tile at once, of the last before the end');
	assert.deepEqual([shotTile.imageSource, innerTile.imageSource], [ImageSource.siteIcon, ImageSource.siteIcon]);
	assert.equal(storedPicture(sandbox, fileTile), WEBP_PICTURE, 'the user\'s own picture stays');
	assert.equal(keptTile.imageSource, undefined, 'and so does a kept one');
	assert.deepEqual([calls.find, calls.allIcons], [2, 0]);
	assert.equal(folder.imageSource, undefined, 'a folder takes no icon');
	assert.equal(await TilePictures.applyToTiles(TilePicture.siteIconOrPage), 0, 'icons already');
	const shots = download.calls;
	assert.equal(await TilePictures.applyToTiles(TilePicture.page), 2);
	assert.equal(download.calls, shots + 2);
	assert.deepEqual([shotTile.imageSource, innerTile.imageSource], [undefined, undefined]);
	assert.equal(await TilePictures.applyToTiles('1'), 0, 'not a kind of picture');
});

test('Apply to tiles, the icon or a screenshot: a site without an icon keeps its screenshot', async () => {
	const sandbox = await setup([bookmark('a')]);
	await sync(sandbox);
	const { TilePictures } = sandbox.app, tile = sandbox.app.node.children[0], download = instantDownload(sandbox);
	await TilePictures.refresh(tile);
	fakeSiteIcons(sandbox, NO_ICONS);
	assert.equal(await TilePictures.applyToTiles(TilePicture.siteIconOrPage), 1, 'looked at');
	assert.equal(download.calls, 1, 'no new screenshot');
	assert.equal(tile.imageSource, undefined);
	assert.equal(storedPicture(sandbox, tile), WEBP_PICTURE);
});

test('an icon chosen in the icon picker is the user\'s own picture: Refresh keeps it, Apply to tiles leaves it', async () => {
	const PICKED_PICTURE = 'data:image/webp;base64,UElDSw==';
	const sandbox = await setup([bookmark('a')]);
	await sync(sandbox);
	const { GridNodes, TilePictures } = sandbox.app, tile = sandbox.app.node.children[0], download = instantDownload(sandbox);
	fakeSiteIcons(sandbox, SITE_ICONS);
	await GridNodes.updateNode(tile, { image: PICKED_PICTURE, imageSource: ImageSource.icon });
	await TilePictures.refresh(tile);
	assert.equal(storedPicture(sandbox, tile), PICKED_PICTURE, 'Refresh keeps it');
	assert.equal(tile.imageSource, ImageSource.icon);
	assert.equal(download.calls, 0, 'no screenshot');
	assert.equal(await TilePictures.applyToTiles(TilePicture.siteIcon), 0, 'Apply to tiles leaves it');
	assert.equal(await TilePictures.applyToTiles(TilePicture.page), 0);
	assert.equal(storedPicture(sandbox, tile), PICKED_PICTURE);
});

test('Apply to tiles makes the pictures of a few tiles at a time, and of every tile in the end', async () => {
	const TILE_COUNT = 10;
	const sandbox = await setup(Array.from({ length: TILE_COUNT }, (unused, index) => bookmark('t' + index)));
	await sync(sandbox);
	const { TilePictures } = sandbox.app, finishers = [], made = [];
	let underWay = 0, mostAtOnce = 0, shown = 0;
	TilePictures._make = tile => new Promise(resolve => { // a picture that is made when the test says so
		mostAtOnce = Math.max(mostAtOnce, ++underWay);
		finishers.push(() => { underWay--; made.push(tile.id); resolve(null); });
	});
	const applied = TilePictures.applyToTiles(TilePicture.siteIcon, () => { shown++; });
	await settle(0);
	assert.equal(finishers.length, TilePictures.APPLY_AT_ONCE, 'started together');
	while (made.length < TILE_COUNT) {
		finishers.shift()();
		await settle(0);
	}
	assert.equal(await applied, TILE_COUNT);
	assert.deepEqual([mostAtOnce, made.length], [TilePictures.APPLY_AT_ONCE, TILE_COUNT], 'never more at once');
	assert.ok(shown >= 2 && shown < TILE_COUNT, 'the pages are not told after each tile: ' + shown);
});

test('Apply to tiles tells the pages of the first tile at once, then at most once every APPLY_REPORT_MS, and of the last ones before it ends', async () => {
	const TILE_COUNT = 6, REPORT_MS = 60;
	const sandbox = await setup(Array.from({ length: TILE_COUNT }, (unused, index) => bookmark('t' + index)));
	await sync(sandbox);
	const { TilePictures } = sandbox.app, finishers = [];
	TilePictures._make = () => new Promise(resolve => { finishers.push(() => resolve(null)); });
	TilePictures.APPLY_REPORT_MS = REPORT_MS;
	let shown = 0;
	const applied = TilePictures.applyToTiles(TilePicture.siteIcon, () => { shown++; });
	const finish = async count => {
		for (let i = 0; i < count; i++) {
			finishers.shift()();
			await settle(0);
		}
	};
	await settle(0);
	await finish(1);
	assert.equal(shown, 1, 'the first tile at once');
	await finish(2);
	assert.equal(shown, 1, 'the next ones wait');
	await settle(REPORT_MS * 3);
	assert.equal(shown, 2, 'told once for both');
	await finish(3); // the first of them at once again, the other two wait
	assert.equal(await applied, TILE_COUNT);
	assert.equal(shown, 4, 'the last ones before it ends');
	await settle(REPORT_MS * 2);
	assert.equal(shown, 4, 'nothing left waiting');
});

test('a new title from the site goes to the bookmark, alone; a new picture alone changes no bookmark', async () => {
	const sandbox = await setup([bookmark('a'), bookmark('b')]);
	await sync(sandbox);
	const { TilePictures } = sandbox.app, [tile, iconTile] = sandbox.app.node.children;
	const bookmarkUpdates = () => plain(sandbox.browser.calls.filter(call => call[0] === 'update'));
	sandbox.app.SiteInfos.fromFrame = url => Promise.resolve({ url, title: 'A', screenshot: WEBP_PICTURE }); // the title it has
	await TilePictures.refresh(tile);
	fakeSiteIcons(sandbox, { title: 'B', icons: SITE_ICONS.icons });
	await TilePictures.useSiteIcon(iconTile);
	assert.deepEqual(bookmarkUpdates(), [], 'the same titles: no bookmark changed');
	sandbox.app.SiteInfos.fromFrame = url => Promise.resolve({ url, title: 'New A', screenshot: WEBP_PICTURE });
	await TilePictures.refresh(tile);
	assert.deepEqual(bookmarkUpdates(), [['update', 'a', { title: 'New A' }]], 'the address is the bookmark\'s already');
});

// ----- a picture storage refuses (the profile's storage is full) -----
test('a picture storage refuses is not the tile\'s: the tile keeps the one it had, or gets none, and the tree is saved that way', async () => {
	const sandbox = await setup([bookmark('a'), bookmark('b'), bookmark('c')]);
	await sync(sandbox);
	const { GridNodes, TilePictures } = sandbox.app, [shotTile, newTile, fileTile] = sandbox.app.node.children, local = sandbox.browser.storage.local;
	sandbox.console = { ...console, error: () => {} }; // each failure is logged
	instantDownload(sandbox);
	await TilePictures.refresh(shotTile);
	await GridNodes.updateNode(fileTile, { image: KEPT_PICTURE, imageSource: ImageSource.file });
	const savedPictures = [], workingSave = GridNodes.save, workingSet = local.set;
	GridNodes.save = () => { savedPictures.push(newTile.image); return workingSave(); };
	local.set = items => Object.keys(items).some(key => key.startsWith('img_')) ? Promise.reject(new Error('quota')) : workingSet(items);
	sandbox.app.SiteInfos.fromFrame = url => Promise.resolve({ url, title: 'Again', screenshot: 'data:image/webp;base64,QUdBSU4=' });
	await TilePictures.refresh(shotTile);
	await TilePictures.refresh(newTile);
	await GridNodes.updateNode(fileTile, { image: 'data:image/webp;base64,TkVX', imageSource: ImageSource.file });
	assert.deepEqual([shotTile.image, newTile.image, fileTile.image], ['1', '0', '1'], 'Refresh, Refresh of a tile without a picture, a picture from a file');
	assert.deepEqual(plain(await sandbox.app.Images.get(['a', 'c'])), { a: WEBP_PICTURE, c: KEPT_PICTURE }, 'the pictures they had');
	assert.ok(savedPictures.length && !savedPictures.includes('1'), 'the tile without a picture is never saved as having one');
});
