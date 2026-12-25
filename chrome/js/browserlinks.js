// Quick Dial NG for Chrome — the dial page: tiles with an address of the browser itself (chrome://settings, edge://...).
// Chrome doesn't follow such a link from a page, so the tab is sent there instead.
(function(){
	const WEB_ADDRESS = /^(https?|file|ftp|mailto):/i;
	const MIDDLE_BUTTON = 1;
	const open = e => {
		const link = e.target.closest ? e.target.closest('a[href]') : null;
		if(!link || !link.gridNode || !link.gridNode.url || WEB_ADDRESS.test(link.gridNode.url)) return;
		if(e.type == 'auxclick' && e.button != MIDDLE_BUTTON) return;
		e.preventDefault();
		const url = link.gridNode.url, inNewTab = e.button == MIDDLE_BUTTON || e.ctrlKey || e.metaKey;
		const opened = inNewTab || link.target == '_blank' ? browser.tabs.create({ url, active: !inNewTab }) : browser.tabs.update({ url });
		opened.catch(error => console.warn('Quick Dial NG: Chrome did not open ' + url, error));
	};
	document.addEventListener('click', open);
	document.addEventListener('auxclick', open);
})();
