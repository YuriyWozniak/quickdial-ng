// The shared UI helpers (js/ui.js) used with the keyboard, and where a click or a key must not get through:
// Settings' sections by arrow keys, a picture's "Choose" label by Enter and Space, the dialog (the focus stays
// inside, a click beside it cancels, a confirmation starts on Cancel) and the Properties popup's frame on the dial
// (Escape, the context menu, a click beside it, one popup at a time).
// What the dialogs and the popup are for is tested where they are used (dial-edit.js, properties.js, settings-page.js).
//
// Starts from: a fresh profile with the standard bookmarks (lib/fixtures.js); drawing pages works (stubDrawWindow).
// Nothing is changed: every dialog is cancelled.
'use strict';
const { freshProfile, stubDrawWindow, englishText } = require('../lib/fixtures');

// The id of the section shown, whether its button has the focus, and how many sections are shown
const shownSection = testPage => testPage.inDial(() => {
	const selected = [...document.querySelectorAll('[role=tab]')].filter(tab => tab.getAttribute('aria-selected') === 'true');
	const shownPanels = [...document.querySelectorAll('[role=tab]')].filter(tab => !document.getElementById(tab.getAttribute('aria-controls')).hidden);
	return [selected[0].id, document.activeElement === selected[0], selected.length, shownPanels.length === 1 && shownPanels[0] === selected[0]];
});
// What has the focus in the dial's open dialog: 'input', or a button's text
const dialogFocus = testPage => testPage.inDial(() => {
	const focused = document.activeElement;
	return focused.closest('.qd-dialog') ? (focused.tagName === 'INPUT' ? 'input' : focused.textContent) : 'outside the dialog';
});
// The dial's open dialog or popup (its overlay), not counting one that is closing
const OPEN_OVERLAY = '.qd-overlay:not(.is-closing)';
const overlaysOpen = testPage => testPage.inDial(selector => document.querySelectorAll(selector).length, OPEN_OVERLAY);
const overlayGone = testPage => testPage.waitFor('the dialog or popup to close', () => !frameWindow('dial').document.querySelector('.qd-overlay'));
// Dispatches a mouse event on the open overlay itself (beside the dialog or popup); whether the page let it through
const onOverlay = (testPage, type) => testPage.inDial(([selector, eventType]) => document.querySelector(selector).dispatchEvent(new MouseEvent(eventType, { bubbles: true, cancelable: true })), [OPEN_OVERLAY, type]);
const dialBookmarkCount = testPage => testPage.inHost(() => dialFolderBookmarks().length);

module.exports = {
	title: 'UI helpers: sections by keyboard, Choose by Enter, the dialog and the popup (focus, Escape, clicks beside them)',
	async run(testPage) {
		await freshProfile(testPage);
		await stubDrawWindow(testPage);

		// ----- Settings: the sections by keyboard -----
		await testPage.loadSettings();
		const sectionIds = await testPage.inDial(() => [...document.querySelectorAll('[role=tab]')].map(tab => tab.id));
		const first = sectionIds[0], second = sectionIds[1], third = sectionIds[2], last = sectionIds[sectionIds.length - 1];
		const sectionsSeen = [];
		for (const key of ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'End', 'ArrowRight', 'ArrowUp', 'Home', 'a']) {
			await testPage.dial().locator('[role=tab][aria-selected=true]').press(key);
			sectionsSeen.push(await shownSection(testPage));
		}
		testPage.check('the arrow keys, Home and End move through the sections and wrap around; the focus follows, one section is shown',
			testPage.same(sectionsSeen.map(seen => seen[0]), [second, third, second, last, first, last, first, first])
			&& sectionsSeen.every(seen => seen[1] && seen[2] === 1 && seen[3]), sectionsSeen);
		const chooserOpened = [];
		for (const key of ['Enter', 'Space']) {
			const [fileChooser] = await Promise.all([testPage.page.waitForEvent('filechooser'), testPage.dial().locator('#BackgroundImageChoose').press(key)]);
			chooserOpened.push(await fileChooser.element().getAttribute('id'));
		}
		testPage.check('Enter and Space on a picture\'s "Choose" open the file dialog', testPage.same(chooserOpened, ['BackgroundImageFile', 'BackgroundImageFile']), chooserOpened);

		// ----- the dialog: New folder (a text field), then a confirmation -----
		await testPage.loadDial();
		const bookmarksAtStart = await dialBookmarkCount(testPage);
		const dialogBox = testPage.dial().locator(OPEN_OVERLAY + ' > .qd-dialog');
		await testPage.inDial(() => dialPage.createFolder());
		await dialogBox.waitFor();
		await testPage.settled('.qd-dialog');
		const focusSeen = [await dialogFocus(testPage)];
		await dialogBox.locator('input').press('Shift+Tab'); focusSeen.push(await dialogFocus(testPage));
		await dialogBox.locator('.qd-btn').last().press('Tab'); focusSeen.push(await dialogFocus(testPage));
		testPage.check('in a dialog, Tab and Shift+Tab stay inside it: from the field back to the last button, and on to the field',
			testPage.same(focusSeen, ['input', englishText('dialogNewFolderCreate'), 'input']), focusSeen);
		const menuAllowed = await onOverlay(testPage, 'contextmenu');
		await testPage.inDial(selector => document.querySelector(selector + ' > .qd-dialog').dispatchEvent(new MouseEvent('mousedown', { bubbles: true })), OPEN_OVERLAY);
		const openAfterClickInside = await overlaysOpen(testPage);
		await onOverlay(testPage, 'mousedown');
		await overlayGone(testPage);
		await testPage.idle();
		const bookmarksAfterCancel = await dialBookmarkCount(testPage);
		testPage.check('a click in the dialog keeps it, a click beside it cancels: no folder is made; no context menu on it',
			openAfterClickInside === 1 && !menuAllowed && bookmarksAfterCancel === bookmarksAtStart, [openAfterClickInside, menuAllowed, bookmarksAtStart, bookmarksAfterCancel]);
		await testPage.inDial(() => dialPage.deleteNode(document.querySelector('table.qd-grid a.is-bookmark')));
		await dialogBox.waitFor();
		const confirmation = { role: await dialogBox.getAttribute('role'), focus: await dialogFocus(testPage) };
		await testPage.page.keyboard.press('Enter'); // on Cancel: the button's own action, not OK
		await overlayGone(testPage);
		await testPage.idle();
		const bookmarksAfterEnter = await dialBookmarkCount(testPage);
		testPage.check('a confirmation to delete starts on Cancel, and Enter there deletes nothing',
			confirmation.role === 'alertdialog' && confirmation.focus === englishText('buttonCancel') && bookmarksAfterEnter === bookmarksAtStart, [confirmation, bookmarksAfterEnter]);

		// ----- the popup's frame on the dial -----
		const openPopup = async id => {
			await testPage.inDial(nodeId => dialPage.editProperties({ gridNode: { id: nodeId } }), id);
			await testPage.waitFor('Properties to load', nodeId => {
				const popup = frameWindow('dial').document.querySelector('.qd-overlay:not(.is-closing) .qd-frame iframe');
				return popup && popup.src.endsWith('id=' + nodeId) && popup.contentWindow.propertiesPage && popup.contentWindow.propertiesPage.node;
			}, id);
			await testPage.settled('.qd-frame');
		};
		// Whether the dial's own context menu would open (the popup keeps it away while it is open)
		const dialMenuAllowed = () => testPage.inDial(() => window.dispatchEvent(new MouseEvent('contextmenu', { cancelable: true })));
		await openPopup('b1');
		await openPopup('b2');
		const popupsOpen = await overlaysOpen(testPage);
		testPage.check('a second popup replaces the first: one at a time', popupsOpen === 1, popupsOpen);
		const whileOpen = { menu: await dialMenuAllowed(), clickBeside: await onOverlay(testPage, 'mousedown'), open: await overlaysOpen(testPage),
			focusInFrame: await testPage.inDial(() => document.activeElement.tagName) };
		testPage.check('while the popup is open: no context menu of the dial, and a click beside the popup keeps it and its focus',
			!whileOpen.menu && !whileOpen.clickBeside && whileOpen.open === 1 && whileOpen.focusInFrame === 'IFRAME', whileOpen);
		await testPage.inDial(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))); // the focus is on the dial, outside the frame
		await overlayGone(testPage);
		const menuAfterClose = await dialMenuAllowed();
		testPage.check('Escape on the dial closes the popup, and the dial has its context menu again', menuAfterClose);
	}
};
