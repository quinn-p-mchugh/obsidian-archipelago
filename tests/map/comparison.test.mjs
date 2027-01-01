/** Goes through the whole map-or-list comparison, a week in a few seconds. */

import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import {
	button,
	clickCells,
	createRealm,
	launchBrowser,
	openPreview,
	readRealm,
} from './helpers.mjs';

const DAY = 24 * 60 * 60 * 1000;

let browser;
before(async () => {
	browser = await launchBrowser();
});
after(() => browser.close());

/** Moves the plugin's clock forward. */
function skipDays(page, days) {
	return page.evaluate((extra) => {
		const now = Date.now.bind(Date);
		Date.now = () => now() + extra;
	}, days * DAY);
}

/** Answers a number of recall questions. */
async function recall(page, count, rating = 'Got it') {
	for (let index = 0; index < count; index++) {
		await button(page, 'Reveal').click();
		await button(page, rating).click();
	}
}

test('the comparison runs from start to result', async () => {
	const page = await openPreview(browser);
	await createRealm(page);
	await button(page, 'Stop placing').click();
	await button(page, 'Compare').click();
	await page.getByText('50 notes in this folder can be used.').waitFor();
	await button(page, 'Start').click();

	await button(page, 'Place 24 notes on the map').click();
	await page.getByText('24 notes to place').waitFor();
	const cells = Array.from({ length: 24 }, (_, index) => [
		(index % 6) - 3,
		Math.floor(index / 6) - 1,
	]);
	await clickCells(page, cells);
	await page.getByText('24 notes placed').waitFor();
	const { mapNotes } = await page.evaluate(
		() => window.plugin.data.current.comparison,
	);
	const { notes } = await readRealm(page);
	assert.deepEqual(notes.map(({ file }) => file).sort(), [...mapNotes].sort());

	// The list notes are held back, so only the two spare notes are offered.
	await button(page, 'Place notes (2)').waitFor();
	await button(page, 'Back to the comparison').click();
	await button(page, 'Read 24 notes in a list').click();
	for (let index = 0; index < 24; index++) await button(page, 'Next').click();
	await button(page, "I'm done reading").click();

	await button(page, 'Walk the map notes').click();
	await recall(page, 5);
	// Stopping partway keeps what is done.
	await button(page, 'Stop').click();
	await button(page, 'Compare').click();
	await button(page, 'Walk the map notes').click();
	await page.getByText('1 of 19').waitFor();
	await recall(page, 19);
	await button(page, 'Back to the comparison').click();
	await button(page, 'Practice the list notes').click();
	await page.getByText("What's number 1 on your list?").waitFor();
	await recall(page, 24);

	await page.getByText(/The next step opens/).waitFor();
	await button(page, 'Close window').click();
	await skipDays(page, 2.01);
	await button(page, 'Compare').click();
	await button(page, 'Practice the list notes again').click();
	await recall(page, 24);
	await button(page, 'Walk the map notes again').click();
	await recall(page, 24);
	await button(page, 'Back to the comparison').click();

	await page.getByText(/The next step opens/).waitFor();
	await button(page, 'Close window').click();
	await skipDays(page, 5.01);
	await button(page, 'Compare').click();
	await button(page, 'Write down every note you remember').click();
	const written = mapNotes
		.slice(0, 9)
		.map((path) => path.split('/').at(-1).replace('.md', ''));
	await page.getByRole('textbox').fill(written.join('\n').toLowerCase());
	await button(page, "I can't remember any more").click();
	await button(page, 'Check what you wrote').click();
	assert.equal(await page.locator('input:checked').count(), 9);
	await button(page, 'Save').click();
	await button(page, 'Recall all 48 notes from their titles').click();
	await recall(page, 48);

	await page.getByText('The map is clearly ahead').waitFor();
	const rows = await page.locator('tbody tr').allInnerTexts();
	assert.match(rows[0], /9 of 24\s+0 of 24/);
	assert.match(rows[1], /24 of 24\s+24 of 24/);
	assert.deepEqual(page.errors, []);
});
