/** Checks the gallery, people's own packs, and the settings. */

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

let browser;
before(async () => {
	browser = await launchBrowser();
});
after(() => browser.close());

/** Adds made-up pictures to the art folder, as if a pack was unzipped. */
function addPictures(page, paths) {
	return page.evaluate(async (names) => {
		const canvas = document.createElement('canvas');
		canvas.width = 40;
		canvas.height = 60;
		const context = canvas.getContext('2d');
		context.fillStyle = '#c03030';
		context.fillRect(5, 5, 30, 50);
		const blob = await new Promise((done) => canvas.toBlob(done));
		for (const path of names) {
			const file = await window.app.vault.create(path, '');
			file.bytes = await blob.arrayBuffer();
		}
		await window.plugin.reloadArt();
	}, paths);
}

/** Opens the settings below the map. */
async function openSettings(page) {
	await page.evaluate(() => {
		const { settingTab } = window.plugin;
		document.body.prepend(settingTab.containerEl);
		settingTab.display();
	});
	await page.getByRole('heading', { name: 'Art credits' }).waitFor();
}

const SHED = 'my:Dead Town/houses/old_shed.png';
const gallery = (page) => page.locator('.archipelago-gallery');

test('the gallery shows every pack, and searching narrows it', async () => {
	const page = await openPreview(browser);
	await createRealm(page);
	await button(page, /Choose a different landmark/).click();
	const pictures = gallery(page).locator('section button');
	await pictures.first().waitFor();
	const total = await page.evaluate(
		() => window.plugin.library.packs.flatMap((it) => it.pictures).length,
	);
	assert.equal(await pictures.count(), total);
	await page.getByLabel('Search landmarks').fill('dungeon stairs');
	assert.equal(await pictures.filter({ visible: true }).count(), 1);
	await page.getByLabel('Search landmarks').fill('zzz');
	await page.getByText('No landmarks match.').waitFor();
	await page.getByLabel('Search landmarks').fill('');
	await button(page, 'Castle').hover();
	const preview = page.locator('.archipelago-gallery-preview');
	await preview.getByText('Castle', { exact: true }).waitFor();
	await preview.getByRole('link', { name: 'Kay Lousberg' }).waitFor();
	await button(page, 'Castle').click();
	await clickCells(page, [[0, 0]]);
	const { notes } = await readRealm(page);
	assert.equal(notes[0].archipelago.landmark, 'medieval/Castle');
	assert.deepEqual(page.errors, []);
	await page.context().close();
});

test('arrow keys move through the gallery', async () => {
	const page = await openPreview(browser);
	await createRealm(page);
	await button(page, /Choose a different landmark/).click();
	await button(page, 'Archery range').focus();
	const focused = () =>
		page.evaluate(() => document.activeElement.getAttribute('aria-label'));
	await page.keyboard.press('ArrowRight');
	assert.equal(await focused(), 'Bare peak');
	await page.keyboard.press('ArrowDown');
	const below = await focused();
	assert.notEqual(below, 'Bare peak');
	await page.keyboard.press('ArrowUp');
	assert.equal(await focused(), 'Bare peak');
	await page.context().close();
});

test('a folder dropped into the art folder becomes a pack', async () => {
	const page = await openPreview(browser);
	await addPictures(page, [
		'Archipelago art/Dead Town/houses/old_shed.png',
		'Archipelago art/Dead Town/houses/readme.txt',
	]);
	await createRealm(page);
	await button(page, /Choose a different landmark/).click();
	await gallery(page).getByRole('heading', { name: 'Dead Town' }).waitFor();
	await button(page, 'Old shed').click();
	await clickCells(page, [[0, 0]]);
	const { notes } = await readRealm(page);
	assert.equal(notes[0].archipelago.landmark, SHED);
	await page.waitForFunction((id) => window.plugin.images.landmark(id), SHED);
	assert.ok(await page.evaluate((id) => window.plugin.images.ground(id), SHED));

	// Renaming the picture keeps it. Deleting it keeps the note's place.
	await page.evaluate(() => {
		const folder = 'Archipelago art/Dead Town';
		window.app.vault.rename(`${folder}/houses/old_shed.png`, `${folder}/hut.png`);
	});
	const hut = 'my:Dead Town/hut.png';
	await page.waitForFunction((id) => window.plugin.images.landmark(id), hut);
	assert.equal((await readRealm(page)).notes[0].archipelago.landmark, hut);
	await page.evaluate(() =>
		window.app.vault.remove('Archipelago art/Dead Town/hut.png'),
	);
	await page.waitForFunction((id) => window.plugin.images.isMissing(id), hut);
	assert.equal((await readRealm(page)).notes.length, 1);
	assert.deepEqual(page.errors, []);
	await page.context().close();
});

test('settings fit a pack, credit every creator, and report missing art', async () => {
	const page = await openPreview(browser);
	await addPictures(page, ['Archipelago art/Dead Town/shed.png']);
	await createRealm(page);
	await button(page, /Choose a different landmark/).click();
	await button(page, 'Shed').click();
	await clickCells(page, [[0, 0]]);
	await openSettings(page);
	await page.getByLabel('Pictures have their own ground').check();
	const id = 'my:Dead Town/shed.png';
	await page.waitForFunction(
		(it) =>
			window.plugin.images.landmark(it) && !window.plugin.images.ground(it),
		id,
	);
	for (const name of ['Kay Lousberg', 'Isa Lousberg']) {
		await page.getByRole('link', { name, exact: true }).first().waitFor();
	}
	await page.getByLabel('Art folder').fill('Elsewhere');
	await page.getByLabel('Art folder').blur();
	await page.getByText("picture can't be found: 1").waitFor();
	await button(page, 'Create this folder').click();
	await button(page, 'Create this folder').waitFor({ state: 'detached' });
	assert.deepEqual(page.errors, []);
	await page.context().close();
});
