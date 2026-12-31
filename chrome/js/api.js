// Quick Dial NG for Chrome — the service worker's first script: `browser` as the shared background scripts (js/background/)
// know it from Firefox, on top of Chrome's own API.
//   events       Chrome starts the worker to deliver an event, and only listeners added before its first script ends get it.
//                The background scripts add theirs once the settings are loaded, so the events wait here until then.
//   bookmarks    Chrome's items have no type
//   contextMenus Chrome's items have no onclick, and need ids that are the same each time the worker starts;
//                an item in a submenu doesn't take over the places (contexts) its parent shows in
//   browserAction is called action
(function(){
	const chromeApi = self.browser;
	// A part of Chrome's API with some of its members replaced
	const extend = (part, members) => Object.assign(Object.create(part), members);

	// ---------- events ----------
	// An event with one listener, as the background scripts use it. Until that is added for the first time, what comes
	// waits for it; taken away again (an import), events are dropped, as in Firefox.
	const heldEvent = event => {
		const waiting = [];
		let listener = null, isHeld = true;
		event.addListener((...args) => {
			if(listener) return listener(...args);
			return isHeld ? new Promise(resolve => { waiting.push(() => resolve(listener(...args))); }) : undefined;
		});
		return {
			addListener(added){
				listener = added;
				isHeld = false;
				for(const deliver of waiting.splice(0)) deliver();
			},
			removeListener(){ listener = null; }
		};
	};

	// ---------- bookmarks ----------
	const withType = item => {
		item.type = item.url === undefined ? 'folder' : 'bookmark';
		if(item.children) item.children.forEach(withType);
		return item;
	};
	const { bookmarks } = chromeApi;
	const typedBookmarks = extend(bookmarks, {
		getSubTree: id => bookmarks.getSubTree(id).then(items => items.map(withType)),
		getChildren: id => bookmarks.getChildren(id).then(items => items.map(withType)),
		create: info => bookmarks.create(info).then(withType),
		onCreated: heldEvent(bookmarks.onCreated),
		onChanged: heldEvent(bookmarks.onChanged),
		onMoved: heldEvent(bookmarks.onMoved),
		onRemoved: heldEvent(bookmarks.onRemoved)
	});

	// ---------- context menus ----------
	// Chrome keeps the menus while the worker is stopped. The scripts describe them again at each start (removeAll, then
	// create for each item); Chrome gets them only when they differ from those it has (MENUS_KEY, kept until Chrome closes).
	const { contextMenus, storage } = chromeApi;
	const MENUS_KEY = 'menus';
	const clicked = heldEvent(contextMenus.onClicked);
	let items = [], actions = new Map(), isUpdating = false, lastUpdate = Promise.resolve();
	const update = async () => {
		const wanted = JSON.stringify(items), current = items;
		if((await storage.session.get(MENUS_KEY))[MENUS_KEY] === wanted) return;
		await contextMenus.removeAll();
		for(const item of current) contextMenus.create(item, () => {
			if(chromeApi.runtime.lastError) console.error('Quick Dial NG: menu item ' + item.id, chromeApi.runtime.lastError.message);
		});
		await storage.session.set({ [MENUS_KEY]: wanted });
	};
	const runAction = (info, tab) => {
		const action = actions.get(info.menuItemId);
		if(action) action(info, tab);
	};
	const updateSoon = () => { // Once the scripts have described them all
		if(isUpdating) return;
		isUpdating = true;
		lastUpdate = lastUpdate.then(() => {
			isUpdating = false;
			clicked.addListener(runAction); // Not before: the click that started the worker is waiting, and runs at once
			return update();
		}).catch(e => console.error('Quick Dial NG: the menus could not be made', e));
	};
	const chromePattern = pattern => pattern.replace(/^moz-extension:\/\/\*/, chromeApi.runtime.getURL('').slice(0, -1));
	const menus = extend(contextMenus, {
		removeAll(){
			items = [];
			actions = new Map();
			updateSoon();
			return Promise.resolve();
		},
		create({ onclick, ...item }){
			if(!item.id) item.id = 'item' + items.length;
			const parent = item.parentId && items.find(other => other.id == item.parentId);
			if(!item.contexts && parent) item.contexts = parent.contexts; // Firefox does this itself; in Chrome the item would show for pages only
			if(item.contexts) item.contexts = item.contexts.map(context => context == 'browser_action' ? 'action' : context);
			for(const key of ['documentUrlPatterns', 'targetUrlPatterns']){
				if(item[key]) item[key] = item[key].filter(pattern => !pattern.startsWith('ftp:')).map(chromePattern);
			}
			if(onclick) actions.set(item.id, onclick);
			items.push(item);
			updateSoon();
			return item.id;
		}
	});

	self.browser = extend(chromeApi, {
		bookmarks: typedBookmarks,
		contextMenus: menus,
		browserAction: { onClicked: heldEvent(chromeApi.action.onClicked) },
		runtime: extend(chromeApi.runtime, { onMessage: heldEvent(chromeApi.runtime.onMessage) })
	});
})();
