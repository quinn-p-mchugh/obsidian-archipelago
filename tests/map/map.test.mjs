/** Runs the real plugin in a browser and uses it like a person would. */

import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import {
	button,
	clickCells,
	createRealm,
	launchBrowser,
	openPreview,
	pointAt,
	readRealm,
	settle,
} from './helpers.mjs';

let browser;
before(async () => {
	browser = await launchBrowser();
});
after(() => browser.close());

/** Opens a realm with notes on the given cells, and stops placing. */
async function openMap(cells, options) {
	const page = await openPreview(browser, options);
	await createRealm(page);
	await clickCells(page, cells);
	await button(page, 'Stop placing').click();
	await button(page, 'Done').click();
	await settle(page);
	return page;
}

/** Finds a saved note's cell from its card in the canvas. */
function cellOf(card) {
	return [card.x / 440, card.y / 440];
}

/** Drags with the mouse in small steps. */
async function drag(page, from, to) {
	await page.mouse.move(from.x, from.y);
	await page.mouse.down();
	await page.mouse.move(to.x, to.y, { steps: 8 });
	await page.mouse.up();
}

/** Finds the middle of an island's name. */
function nameAt(page, index) {
	return page.evaluate((position) => {
		const box = document
			.querySelector('.archipelago-canvas')
			.getBoundingClientRect();
		const { left, top, width, height } = [
			...window.view.map.painter.nameBoxes.values(),
		][position];
		return {
			x: box.left + left + width / 2,
			y: box.top + top + height / 2,
		};
	}, index);
}

test('the next note is ready after each tap, and notes are untouched', async () => {
	const page = await openPreview(browser);
	const readNotes = () =>
		page.evaluate(() =>
			window.app.vault.files
				.filter(({ path }) => path.startsWith('Notes/'))
				.map(({ path, text }) => path + text),
		);
	const before = await readNotes();
	await createRealm(page);
	const first = await page.locator('.archipelago-panel h3').innerText();
	await clickCells(page, [
		[0, 0],
		[1, 0],
		[0, 1],
	]);
	const next = await page.locator('.archipelago-panel h3').innerText();
	assert.notEqual(next, first);
	const { islands, notes } = await readRealm(page);
	assert.deepEqual([islands.length, notes.length], [1, 3]);
	assert.deepEqual(await readNotes(), before);
	assert.deepEqual(page.errors, []);
	await page.context().close();
});

test('a new map starts in the middle of the space beside the panel', async () => {
	const page = await openPreview(browser, {
		viewport: { width: 393, height: 800 },
	});
	await createRealm(page);
	await settle(page);
	const { x, y } = await pointAt(page, 0, 0);
	const box = await page.locator('.archipelago-canvas').boundingBox();
	assert.ok(Math.abs(x - box.x - box.width / 2) < 2);
	assert.ok(Math.abs(y - box.y - box.height / 2) < 40);
	await page.context().close();
});

test('taken spaces and channels refuse notes and say why', async () => {
	const page = await openPreview(browser);
	await createRealm(page);
	await clickCells(page, [
		[0, 0],
		[2, 0],
		[1, 0],
	]);
	await page.getByText('Too close to another island').first().waitFor();
	await clickCells(page, [[0, 0]]);
	await page.locator('.notice', { hasText: 'taken' }).waitFor();
	await clickCells(page, [[-1, -1]]);
	await page.locator('.notice', { hasText: 'not at a corner' }).waitFor();
	assert.equal((await readRealm(page)).notes.length, 2);
	await page.context().close();
});

test('"why here" is saved with the note and offered as a hint', async () => {
	const page = await openPreview(browser);
	await createRealm(page);
	await page.getByLabel('Why here?').fill('Busy all day');
	await clickCells(page, [[0, 0]]);
	const { notes } = await readRealm(page);
	assert.equal(notes[0].archipelago.why, 'Busy all day');
	assert.equal(await page.getByLabel('Why here?').inputValue(), '');
	await button(page, 'Stop placing').click();
	await button(page, 'Walk these now').click();
	const panel = page.locator('.archipelago-panel');
	assert.doesNotMatch(await panel.innerText(), /Busy all day/);
	await button(page, 'Hint').click();
	assert.match(await panel.innerText(), /Busy all day/);
	await page.context().close();
});

test('dragging a note moves only that note, and undo puts it back', async () => {
	const page = await openMap([
		[0, 0],
		[1, 0],
		[2, 0],
	]);
	const start = await readRealm(page);
	await drag(page, await pointAt(page, 2, 0), await pointAt(page, 0, 1));
	const moved = await readRealm(page);
	assert.deepEqual(cellOf(moved.notes[2]), [0, 1]);
	assert.deepEqual(moved.notes.slice(0, 2), start.notes.slice(0, 2));
	await page.locator('.notice').getByRole('button').click();
	const undone = await readRealm(page);
	assert.deepEqual(cellOf(undone.notes[2]), [2, 0]);
	await page.context().close();
});

test('opening a panel does not slide the map', async () => {
	const page = await openMap([
		[0, 0],
		[1, 0],
	]);
	const start = await pointAt(page, 0, 0);
	await clickCells(page, [[0, 0]]);
	await settle(page);
	assert.ok(await button(page, 'Open note').isVisible());
	const { x, y } = await pointAt(page, 0, 0);
	assert.ok(Math.hypot(x - start.x, y - start.y) < 1);
	await page.context().close();
});

test('a first tap right after opening is not a double tap', async () => {
	const page = await openPreview(browser);
	const taps = await page.evaluate(() => {
		const { gestures } = window.view.map;
		const taps = [];
		gestures.handlers.onTap = () => taps.push('tap');
		gestures.handlers.onDoubleTap = () => taps.push('double tap');
		// The page has been open for a tenth of a second.
		gestures.tap({ pointerType: 'mouse', timeStamp: 100 }, { x: 0, y: 0 });
		gestures.tap({ pointerType: 'mouse', timeStamp: 200 }, { x: 0, y: 0 });
		gestures.tap({ pointerType: 'mouse', timeStamp: 300 }, { x: 0, y: 0 });
		return taps;
	});
	assert.deepEqual(taps, ['tap', 'double tap', 'tap']);
	await page.context().close();
});

test('dragging a name moves the island and keeps its shape', async () => {
	const page = await openMap([
		[0, 0],
		[1, 0],
		[0, 1],
	]);
	const start = await readRealm(page);
	const from = await nameAt(page, 0);
	await drag(page, from, { x: from.x + 220, y: from.y - 120 });
	const moved = await readRealm(page);
	const steps = moved.notes.map(({ x, y }, index) => [
		x - start.notes[index].x,
		y - start.notes[index].y,
	]);
	assert.notDeepEqual(steps[0], [0, 0]);
	assert.ok(steps.every((step) => step.join() === steps[0].join()));
	await page.context().close();
});

test('tapping the top of a tall landmark selects it, not the tile behind', async () => {
	const page = await openMap([
		[0, 0],
		[1, 0],
		[1, 1],
	]);
	const title = await page.evaluate(() => {
		const { store } = window.plugin;
		const front = [...store.realm.notes.values()][2];
		store.edit(new Map([[front.id, { ...front, landmark: 'medieval/Castle' }]]));
		return front.note.split('/').at(-1).replace('.md', '');
	});
	await page.waitForFunction(() => window.plugin.images.landmark('medieval/Castle'));
	const { x, y } = await pointAt(page, 1, 1);
	const zoom = await page.evaluate(() => window.view.map.view.zoom);
	await page.mouse.click(x, y - 105 * zoom);
	assert.equal(await page.locator('.archipelago-panel h3').innerText(), title);
	await page.context().close();
});

test('on a phone, a swipe pans and only a long press moves a note', async () => {
	const page = await openMap(
		[
			[0, 0],
			[1, 0],
		],
		{ viewport: { width: 393, height: 800 }, hasTouch: true, isMobile: true },
	);
	const client = await page.context().newCDPSession(page);
	const touch = (type, points) =>
		client.send('Input.dispatchTouchEvent', { type, touchPoints: points });
	const swipe = async (from, to, hold) => {
		await touch('touchStart', [from]);
		await page.waitForTimeout(hold);
		for (let step = 1; step <= 8; step++) {
			const part = step / 8;
			await touch('touchMove', [
				{
					x: from.x + (to.x - from.x) * part,
					y: from.y + (to.y - from.y) * part,
				},
			]);
		}
		await touch('touchEnd', []);
	};
	const start = await readRealm(page);
	const viewBefore = await page.evaluate(() => window.view.map.view);
	const note = await pointAt(page, 1, 0);
	await swipe(note, { x: note.x - 60, y: note.y + 50 }, 0);
	assert.deepEqual(await readRealm(page), start);
	const viewAfter = await page.evaluate(() => window.view.map.view);
	assert.notEqual(viewAfter.x, viewBefore.x);
	await swipe(await pointAt(page, 1, 0), await pointAt(page, 0, 1), 550);
	const moved = await readRealm(page);
	assert.deepEqual(cellOf(moved.notes[1]), [0, 1]);
	await page.context().close();
});

test('touches on the map stay away from the sidebar swipe, except at the edge', async () => {
	const page = await openMap([[0, 0]], {
		viewport: { width: 393, height: 800 },
		hasTouch: true,
	});
	const heard = await page.evaluate(() => {
		const xs = [];
		document.addEventListener('touchstart', (event) =>
			xs.push(event.touches[0].clientX),
		);
		const canvas = document.querySelector('.archipelago-canvas');
		for (const clientX of [5, 200, 388]) {
			const touch = new Touch({
				identifier: 1,
				target: canvas,
				clientX,
				clientY: 300,
			});
			canvas.dispatchEvent(
				new TouchEvent('touchstart', { touches: [touch], bubbles: true }),
			);
		}
		return xs;
	});
	assert.deepEqual(heard, [5, 388]);
	await page.context().close();
});

test('a walk hides titles until you reveal them, then saves the rating', async () => {
	const page = await openMap([
		[0, 0],
		[1, 0],
		[2, 0],
	]);
	await button(page, 'Walk').click();
	await button(page, /What's here/).click();
	const titles = await page.evaluate(() =>
		[...window.plugin.store.realm.notes.values()].map(({ note }) =>
			note.split('/').at(-1).replace('.md', ''),
		),
	);
	const readPage = () => page.locator('body').innerHTML();
	const hidden = await readPage();
	assert.ok(titles.every((title) => !hidden.includes(title)));
	const areDrawn = await page.evaluate(
		() => window.view.map.scene.areTitlesShown,
	);
	assert.equal(areDrawn, false);
	for (const key of ['3', '1', 'Space']) {
		await page.keyboard.press('Space');
		await page.getByText('How well did you recall it?').waitFor();
		await page.keyboard.press(key);
	}
	await page.getByText('3 notes: 1 got it, 1 forgot, 1 not rated.').waitFor();
	const answers = await page.evaluate(() => window.plugin.saved.answers);
	assert.deepEqual(
		answers.map(({ rating }) => rating),
		['got', 'forgot'],
	);
	await page.context().close();
});

test('a new file arriving mid-walk does not hide a revealed note', async () => {
	const page = await openMap([[0, 0]]);
	await button(page, 'Walk').click();
	await button(page, /What's here/).click();
	await button(page, 'Reveal').click();
	await page.evaluate(() => window.app.vault.create('Notes/New.md', 'New'));
	assert.ok(await page.getByText('How well did you recall it?').isVisible());
	await page.context().close();
});

test('"Where is it?" checks the landmark you tap', async () => {
	const page = await openMap([
		[0, 0],
		[1, 0],
	]);
	await button(page, 'Walk').click();
	await button(page, /Where is it/).click();
	const answer = async () => {
		const current = await page.evaluate(() => {
			const { walk } = window.view.activity;
			const notes = [...window.plugin.store.realm.notes.keys()];
			return notes.indexOf(walk.currentId);
		});
		return current;
	};
	await clickCells(page, [[await answer(), 0]]);
	await page.getByText("That's it.").waitFor();
	await button(page, 'Next').click();
	await clickCells(page, [[1 - (await answer()), 0]]);
	await page.getByText("Close, it's next door.").waitFor();
	await page.context().close();
});

test('landmarks stay put through renames, deletions, and outside edits', async () => {
	const page = await openMap([
		[0, 0],
		[1, 0],
		[2, 0],
	]);
	const start = await readRealm(page);
	const [first, second] = start.notes;
	await page.evaluate(
		([renamed, deleted]) => {
			window.app.vault.rename(renamed, 'Elsewhere/New name.md');
			window.app.vault.remove(deleted);
		},
		[first.file, second.file],
	);
	await page.waitForTimeout(50);
	const after = await readRealm(page);
	assert.equal(after.notes[0].file, 'Elsewhere/New name.md');
	assert.deepEqual(
		after.notes.map((note) => cellOf(note)),
		start.notes.map((note) => cellOf(note)),
	);
	await clickCells(page, [[1, 0]]);
	await page.getByText(/^Missing: /).waitFor();
	// Someone moves every card in Canvas. The map follows, and keeps its view.
	const view = await page.evaluate(async () => {
		const { vault } = window.app;
		const { realmPath } = window.plugin.data.current;
		const file = vault.getAbstractFileByPath(realmPath);
		const before = window.view.map.view;
		const canvas = JSON.parse(file.text);
		for (const node of canvas.nodes) node.y += 2200;
		file.text = JSON.stringify(canvas);
		vault.trigger('modify', file);
		await new Promise((done) => setTimeout(done, 20));
		return [before, window.view.map.view];
	});
	assert.deepEqual(view[0], view[1]);
	assert.deepEqual(page.errors, []);
	await page.context().close();
});

test('a failed save says so and shows what is really saved', async () => {
	const page = await openPreview(browser);
	await createRealm(page);
	await clickCells(page, [[0, 0]]);
	await readRealm(page);
	await page.evaluate(() => (window.app.vault.shouldFail = true));
	await clickCells(page, [[1, 0]]);
	await page.getByText(/Your last change wasn't saved/).waitFor();
	const count = await page.evaluate(
		() => window.plugin.store.realm.notes.size,
	);
	assert.equal(count, 1);
	await page.context().close();
});

test('an unreadable map is left alone', async () => {
	const page = await openMap([[0, 0]]);
	const text = await page.evaluate(async () => {
		const { vault } = window.app;
		const { realmPath } = window.plugin.data.current;
		const file = vault.getAbstractFileByPath(realmPath);
		file.text = 'Something else';
		vault.trigger('modify', file);
		await new Promise((done) => setTimeout(done, 20));
		return file.text;
	});
	await page.getByText("Your map's file can't be read").waitFor();
	assert.equal(text, 'Something else');
	await page.context().close();
});

test('500 notes draw quickly', async () => {
	const page = await openMap([[0, 0]]);
	const milliseconds = await page.evaluate(() => {
		const { store } = window.plugin;
		const [island] = store.realm.islands.values();
		const lines = Array.from({ length: 500 }, (_, index) => ({
			id: `n${index}`,
			note: `Notes/${index}.md`,
			on: island.island,
			at: [(index % 25) - 12, Math.floor(index / 25) - 9],
			landmark: 'medieval/Cottage',
		}));
		store.edit(new Map(lines.map((line) => [line.id, line])));
		const { map } = window.view;
		map.fitAll();
		const startedAt = performance.now();
		for (let frame = 0; frame < 20; frame++) map.draw(performance.now());
		// Reading a pixel waits for the drawing to finish.
		map.context.getImageData(0, 0, 1, 1);
		return (performance.now() - startedAt) / 20;
	});
	console.log(`500 notes: ${milliseconds.toFixed(1)} ms a frame`);
	assert.ok(milliseconds < 100);
	await page.context().close();
});
