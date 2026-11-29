// Acceptance test: a student gets a lost wallet back, using only the web pages.
//
// User story 8 (D2): As a campus staff member, I want the system to
// automatically compare items and notify whoever lost them, so that I don't
// have to manually track down or contact students myself.
//
// Acceptance criteria:
//   1. When a staff member logs a found item that matches a student's lost
//      report, the student's inbox shows the report as "Matches found".
//   2. The student can review the match (limited details only) and claim it.
//   3. After claiming, the report shows "Ready for pickup" and the building.
//   4. Staff see who the item is held for and can mark it picked up,
//      which closes the student's report.

const { test, expect } = require('@playwright/test');

// log in through the real login page with one of the demo accounts
async function logIn(page, userId) {
	await page.goto('/');
	await page.fill('#userID', userId);
	await page.fill('#password', 'demo');
	await page.click('button[type="submit"]');
}

test('a student claims a matched wallet and staff hand it over', async ({ page }) => {

	await test.step('Given a staff member has logged a found wallet at Cline Library', async () => {
		await logIn(page, 'staff');
		await page.click('#registerFoundLink');
		await expect(page.locator('#submitButton')).toBeEnabled();

		await page.fill('#name', 'Wallet');
		await page.selectOption('#categoryId', { label: 'Personal Items' });
		await page.fill('#color', 'Black');
		await page.fill('#description', 'Black wallet');
		await page.selectOption('#locationId', { label: 'Cline Library' });
		await page.fill('#date', '2026-11-19');
		await page.click('#submitButton');

		await expect(page.locator('#confirmation')).toContainText('success', { ignoreCase: true });
	});

	await test.step('And a student has reported losing a black wallet at Cline Library', async () => {
		await logIn(page, 'lk123');
		await page.click('#reportLostLink');

		await page.fill('input[name="itemName"]', 'Black Wallet');
		await page.selectOption('select[name="category"]', { label: 'Personal Items' });
		await page.fill('input[name="color"]', 'Black');
		await page.fill('input[name="lostDate"]', '2026-11-18');
		await page.selectOption('#locationId', { label: 'Cline Library' });
		await page.fill('input[name="description"]', 'Small black wallet with my student ID');
		await page.click('#submitButton');

		await expect(page.locator('#duplicateItemMessage')).toContainText('submitted successfully');
	});

	await test.step('When the student opens their inbox, then the report shows "Matches found"', async () => {
		await page.click('#myReportsLink');

		const card = page.locator('#openReports .report-card');
		await expect(card).toHaveCount(1);
		await expect(card).toContainText('Black Wallet');
		await expect(card).toContainText('Matches found');
	});

	await test.step('When the student reviews the match, then only limited details are shown', async () => {
		await page.click('text=Review matches');

		const match = page.locator('.matches-panel:popover-open .match-card');
		await expect(match).toHaveCount(1);
		await expect(match).toContainText('Wallet');
		await expect(match).toContainText('Found at Cline Library');
		await expect(match).not.toContainText('Black wallet'); // the description stays private
	});

	await test.step('When the student claims it, then the report is ready for pickup at Cline Library', async () => {
		await page.click('text=Claim this item');

		const card = page.locator('#openReports .report-card');
		await expect(card).toContainText('Ready for pickup');
		await expect(card).toContainText('pick up at Cline Library');
		await expect(card.locator('text=Get directions')).toBeVisible();
	});

	await test.step('When staff check the student\'s ID and mark the wallet picked up', async () => {
		await logIn(page, 'staff');

		const row = page.locator('#staffItemList tr', { hasText: 'Held' });
		await expect(row).toContainText('for lk123@nau.edu');
		await row.locator('text=Mark Picked Up').click();

		// confirm in the pop-up, then close the success message
		await expect(page.locator('#popupTitle')).toHaveText('Confirm Pickup');
		await page.click('#popupConfirm');
		await expect(page.locator('#popupTitle')).toHaveText('Pickup Completed');
		await page.click('#popupConfirm');

		await expect(page.locator('#staffItemList tr', { hasText: 'Held' })).toHaveCount(0);
	});

	await test.step('Then the student\'s report is closed as "Picked up"', async () => {
		await logIn(page, 'lk123');

		await expect(page.locator('#openReports .report-card')).toHaveCount(0);
		await page.click('#closedSummary');
		const closed = page.locator('#closedReports .report-card');
		await expect(closed).toContainText('Black Wallet');
		await expect(closed).toContainText('Picked up');
	});
});
