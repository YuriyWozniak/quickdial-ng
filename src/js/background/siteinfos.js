// Quick Dial NG — background page: title and picture of a site, for its tile.
// Both functions resolve with { url, title, icon, screenshot }, or with null when it failed; they never reject.
// The size and canvas of a tile picture: app.Images.pictureSize and app.Images.canvas.
app.SiteInfos = {};

app.SiteInfos.LOAD_POLL = 300; // How often Capture page checks whether its tab has finished loading (ms)
app.SiteInfos.LOAD_TIMEOUT = 30000; // A page still loading after this long is captured as it is (endless loaders)
app.SiteInfos.MAX_PAGE_BYTES = 20 * 1024 * 1024; // Refresh: a larger answer is not downloaded, or stops at this size (a file, a video: no page to draw)
app.SiteInfos.DRAW_TIMEOUT = 6000; // Refresh: a downloaded page that hasn't finished loading its parts after this long is drawn as it is (ms)

// Opens the page in a background tab, then shows it for a moment to capture it ("Capture page").
// The capture sees the page as the user does, logged in. The tab is closed again whatever happens.
app.SiteInfos.fromNewTab = function(url){
	const SiteInfos = app.SiteInfos;
	const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
	let tabId = null, shownBefore = null; // shownBefore: the tab the user is on when the capture tab is shown
	const screenshot = async () => { // Resolves with { tab, image }: the tab as it was captured and its screenshot
		tabId = (await browser.tabs.create({ url, active: false })).id;
		browser.tabs.update(tabId, { muted: true }).catch(() => {});
		const deadline = Date.now() + SiteInfos.LOAD_TIMEOUT;
		let tab;
		do {
			await wait(SiteInfos.LOAD_POLL);
			tab = await browser.tabs.get(tabId);
		} while(tab.status == 'loading' && Date.now() < deadline);
		[shownBefore] = await browser.tabs.query({ active: true, windowId: tab.windowId }).catch(() => []);
		await browser.tabs.update(tabId, { active: true });
		await wait(app.settings.grid.cells.snapshotDelay);
		tab = await browser.tabs.get(tabId);
		if(!tab.active) throw new Error('the tab was no longer shown'); // The user switched tabs: the picture would show another page
		return { tab, image: await browser.tabs.captureVisibleTab(tab.windowId) };
	};
	// Closes the capture tab. Still shown, it first gives its place back to the tab the user was on: the browser would
	// show the tab next to it instead, which is the dial only when the dial is the last tab.
	const close = async () => {
		if(tabId == null) return;
		const isShown = await browser.tabs.get(tabId).then(tab => tab.active, () => false);
		if(isShown && shownBefore) await browser.tabs.update(shownBefore.id, { active: true }).catch(() => {});
		browser.tabs.remove(tabId).catch(() => {});
	};
	return screenshot().then(
		shot => {
			close();
			return SiteInfos._fromScreenshot(shot.tab, shot.image);
		},
		e => {
			close();
			console.warn('Quick Dial NG: Capture page failed for ' + url, e);
			return null;
		}
	).catch(() => null);
};
// The site infos from a screenshot of its tab: the picture is cut (or stretched) to the tile proportions.
// Measured in the screenshot's own pixels, not the tab's: captureVisibleTab draws at the display scale and the
// tab's zoom (1.5 times the tab's CSS size at 150%), so the tab's width and height would cut off part of the page.
app.SiteInfos._fromScreenshot = async function(tab, image){
	const img = new Image();
	img.src = image;
	await img.decode(); // Drawn only once it is decoded: drawing it earlier gives a blank picture
	const width = img.naturalWidth, height = img.naturalHeight;
	const size = app.Images.pictureSize();
	const { canvas, ctx } = app.Images.canvas(size);
	if(height * size.width / size.height >= width){ // Cut the bottom of the page
		ctx.drawImage(img, 0, 0, width, width / size.width * size.height, 0, 0, size.width, size.height);
	} else { // Wider than the tile: stretched
		ctx.drawImage(img, 0, 0, width, height, 0, 0, size.width, size.height);
	}
	ctx.restore();
	return { url: tab.url, title: tab.title, screenshot: canvas.toDataURL('image/webp', app.Images.quality) };
};

// Downloads the page and draws it in a hidden frame ("Refresh"). Only http and https pages. An error page (a 404)
// is drawn too, as the site shows it.
app.SiteInfos.fromFrame = async function(url){
	if(!/^https?:\/\//i.test(url)) return null; // Only web pages can be fetched (not place:, file:, javascript:...)
	const page = await app.Download.get(url, { maxBytes: app.SiteInfos.MAX_PAGE_BYTES, errorPages: true });
	if(!page) return null;
	return new Promise(resolve => app.SiteInfos._drawPage(url, app.Download.decodePage(page.bytes, page.type), resolve));
};
// Draws a downloaded page (html, from url) in a hidden frame: done(infos), or done(null) when it can't be drawn
app.SiteInfos._drawPage = function(url, html, done){
	const size = app.Images.pictureSize();
	let iframe = document.createElement('iframe');
	const pageLoaded = () => { // onload, or a timeout for pages that never finish: whichever comes first
		if(!iframe) return;
		const title = iframe.contentWindow.document.title || url;
		const { canvas, ctx } = app.Images.canvas(size);
		let screenshot = null;
		try {
			ctx.drawWindow(iframe.contentWindow, 0, 0, size.width, size.height, 'rgb(255, 255, 255)');
			ctx.restore();
			screenshot = canvas.toDataURL('image/webp', app.Images.quality);
		} catch(e) {} // drawWindow (allowed with <all_urls>) is deprecated and may be removed from Firefox: then no picture
		iframe.remove();
		iframe = null;
		done(screenshot && { url, title, screenshot });
	};
	iframe.width = size.width;
	iframe.height = size.height;
	iframe.style.position = 'absolute';
	iframe.scrolling = 'no';
	// The downloaded page is only drawn, never run: the sandbox (no allow-scripts) blocks all of its scripts,
	// forms, pop-ups and navigation, on top of the extension's own content security policy.
	// allow-same-origin keeps the frame readable for its title and for drawWindow.
	iframe.setAttribute('sandbox', 'allow-same-origin');
	iframe.setAttribute('referrerpolicy', 'no-referrer');
	const base = '<base href="' + url.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;') + '">';
	let content = html.replace(/<head(\s[^>]*)?>/i, tag => tag + base); // Relative links resolve against the site
	if(content == html) content = base + html;
	document.body.appendChild(iframe);
	iframe.onload = pageLoaded;
	iframe.srcdoc = content;
	setTimeout(pageLoaded, app.SiteInfos.DRAW_TIMEOUT);
};
