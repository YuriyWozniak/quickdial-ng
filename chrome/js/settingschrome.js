// Quick Dial NG for Chrome — the Settings page: takes out what only Firefox can do, before js/settings.js sets the page up.
document.addEventListener('DOMContentLoaded', () => {
	// A backup over 64 MB: Chrome carries no larger message between the page and the service worker, and says so in English only
	const TOO_LARGE = /maximum allowed size/, { reasonOf } = settingsPage.Backup;
	settingsPage.Backup.reasonOf = error => TOO_LARGE.test(error.message) ? QDCommon.text('chromeBackupTooLarge') : reasonOf(error);
	// Pictures of new tiles: the site's icon is the only kind Chrome can make by itself (js/background.js)
	for(const option of [...GridNewTilePicture.options]) if(+option.value != QDCommon.TilePicture.siteIcon) option.remove();
	// Import from the original Quick Dial: its steps are for Firefox's debugging page
	BtnCopySnippet.closest('.qd-aside').hidden = true;
	// The dial at Chrome's start and behind the Home button: only the user can choose it, in Chrome's own settings
	document.querySelector('[data-i18n=settingsStartPageHint]').after(' ', ...QDStartPages.note());
});
