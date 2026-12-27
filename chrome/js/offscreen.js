// Quick Dial NG for Chrome — the offscreen document (html/offscreen.html): a page nobody sees, where the service worker
// has done what it can't do itself (app.Offscreen in js/background.js). `app` holds the background scripts that need a page.
/* exported app */
// eslint-disable-next-line no-var -- a global shared with the background scripts loaded after this one
var app = { settings: { grid: {} } };
app.IDLE_TIME = 30000; // ms without a request after which the document closes itself

// What the worker has done here, by the names it asks under (app.Platform in js/background.js)
app.WORK = {
	findSiteIcons: (url, onlyBest) => app.SiteIcons.find(url, onlyBest),
	letterPicture: (url, title) => app.SiteIcons.letter(url, title),
	drawIcon: icon => app.SiteIcons.drawIcon(icon),
	cutScreenshot: (tab, image) => app.SiteInfos.fromScreenshot(tab, image),
	toWebp: (dataUrl, maxSize) => app.Images.toWebp(dataUrl, maxSize),
	keepForPages(key, value){
		if(value === null) localStorage.removeItem(key);
		else localStorage.setItem(key, value);
	}
};
app._running = 0;
app._answer = async function({ offscreen, args, grid }){
	clearTimeout(app._idleTimer);
	app._running++;
	try {
		app.settings.grid = grid;
		if(!Object.hasOwn(app.WORK, offscreen)) throw new Error('No such work: ' + offscreen);
		return { value: await app.WORK[offscreen](...args) };
	} catch(e){
		return { error: String(e && e.message || e) };
	} finally {
		if(--app._running == 0) app._idleTimer = setTimeout(() => window.close(), app.IDLE_TIME);
	}
};
browser.runtime.onMessage.addListener(request => request && request.offscreen ? app._answer(request) : undefined);

// Chrome never ends decode() of a JPEG, PNG or WebP picture in a page that is not shown: once loaded, it can be drawn
HTMLImageElement.prototype.decode = function(){
	return new Promise((resolve, reject) => {
		const loaded = () => { if(this.naturalWidth) resolve(); else reject(new Error('Not a picture')); };
		if(this.complete) loaded();
		else {
			this.addEventListener('load', () => resolve(), { once: true });
			this.addEventListener('error', () => reject(new Error('Not a picture')), { once: true });
		}
	});
};
