// Quick Dial NG for Chrome — the Settings page: takes out what only Firefox can do, before js/settings.js sets the page up.
document.addEventListener('DOMContentLoaded', () => {
	// Pictures of new tiles: the site's icon is the only kind Chrome can make by itself (js/background.js)
	for(const option of [...GridNewTilePicture.options]) if(+option.value != QDCommon.TilePicture.siteIcon) option.remove();
	// Import from the original Quick Dial: its steps are for Firefox's debugging page
	BtnCopySnippet.closest('.qd-aside').hidden = true;
	// The dial at Chrome's start and behind the Home button: only the user can choose it, in Chrome's own settings
	document.querySelector('[data-i18n=settingsStartPageHint]').after(' ' + QDCommon.text('chromeStartHint'), QDStartPages.buttons());
});
