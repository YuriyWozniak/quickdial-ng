// Quick Dial NG for Chrome — the offscreen document (html/offscreen.html): a page nobody sees, where the service worker
// has done what it can't do itself (app.Offscreen in js/background.js). `app` holds the background scripts that need a page.
/* exported app */
// eslint-disable-next-line no-var -- a global shared with the background scripts loaded after this one
var app = { settings: { grid: {} } };
app.IDLE_TIME = 30000; // ms without a request after which the document closes itself

app.keepForPages = function(key, value){
	if(value === null) localStorage.removeItem(key);
	else localStorage.setItem(key, value);
};
app._running = 0;
app._answer = async function({ offscreen, args, grid }){
	const [part, name] = offscreen.split('.');
	clearTimeout(app._idleTimer);
	app._running++;
	try {
		app.settings.grid = grid;
		return { value: await (name ? app[part][name] : app[part])(...args) };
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
