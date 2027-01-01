import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	createRealmFile,
	editRealmFile,
	isRealmFile,
	parseRealmFile,
	setFolder,
	UnreadableRealmError,
} from '../../src/core/canvasFile';
import {
	moveIsland,
	moveNote,
	placeNote,
	removeNote,
	updateNote,
} from '../../src/core/edits';
import { History } from '../../src/core/history';
import {
	type Change,
	cellOf,
	countConflicts,
	emptyRealm,
	type Realm,
} from '../../src/core/realm';
import { apply, noteAt, place, randomCell, seededRandom } from './helpers';

interface Node {
	id: string;
	type: string;
	x: number;
	y: number;
	[key: string]: unknown;
}

interface Canvas {
	nodes: Node[];
	edges: { id: string; fromNode: string; toNode: string }[];
	[key: string]: unknown;
}

/** Applies a change to text, and fails the test if there isn't one. */
function edit(text: string, change: Change | null): string {
	assert.ok(change);
	return editRealmFile(text, change);
}

/** Writes a file with notes on the given cells. */
function fileWith(...placed: [string, number, number][]): string {
	return placed.reduce((text, [path, q, r]) => {
		const { realm } = parseRealmFile(text);
		const note = { path, landmark: 'oak' };
		return edit(text, placeNote(realm, note, { q, r }, 'Garden'));
	}, createRealmFile('Garden'));
}

/** Changes a canvas the way Obsidian or a person would. */
function inCanvas(text: string, change: (canvas: Canvas) => void): string {
	const canvas = JSON.parse(text) as Canvas;
	change(canvas);
	return JSON.stringify(canvas);
}

/** Finds a note's card. */
function cardOf(canvas: Canvas, path: string): Node {
	const card = canvas.nodes.find(({ file }) => file === path);
	assert.ok(card);
	return card;
}

/** Finds where a note stands. */
function standing(realm: Realm, path: string): [number, number] {
	const { q, r } = cellOf(realm, noteAt(realm, path));
	return [q, r];
}

test('a new file is an empty canvas that names its folder', () => {
	const text = createRealmFile('Notes: "odd" name');
	const { realm, folder } = parseRealmFile(text);
	assert.equal(realm.notes.size, 0);
	assert.equal(folder, 'Notes: "odd" name');
	assert.ok(isRealmFile(text));
	assert.equal(isRealmFile('{"nodes":[],"edges":[]}'), false);
	assert.equal(parseRealmFile(setFolder(text, 'Yard')).folder, 'Yard');
});

test('plain Canvas gets a card for each note and a group around each island', () => {
	const text = fileWith(['Bees.md', 0, 0], ['Soil.md', 1, 0], ['Sea.md', 5, 5]);
	const { nodes, edges } = JSON.parse(text) as Canvas;
	const groups = nodes.filter(({ type }) => type === 'group');
	const cards = nodes.filter(({ type }) => type === 'file');
	assert.deepEqual(
		cards.map(({ file, x, y }) => [file, x, y]),
		[
			['Bees.md', 0, 0],
			['Soil.md', 440, 0],
			['Sea.md', 2200, 2200],
		],
	);
	const first = groups.find(({ label }) => label === 'Garden');
	assert.deepEqual(
		[first?.x, first?.y, first?.width, first?.height],
		[-20, -20, 880, 440],
	);
	assert.equal(groups.length, 2);
	assert.deepEqual(edges, []);
});

test('saved notes are read back the same', () => {
	const text = fileWith(['Bees.md', 0, 0], ['Soil.md', 1, 0]);
	const { realm } = parseRealmFile(text);
	const { id } = noteAt(realm, 'Bees.md');
	const change = updateNote(realm, id, { why: 'Busy', landmark: 'peak' });
	const after = parseRealmFile(edit(text, change)).realm;
	assert.deepEqual(after, apply(realm, change));
	const cleared = edit(text, updateNote(after, id, { why: undefined }));
	assert.doesNotMatch(cleared, /Busy/);
});

test('2,000 random edits read back the same from the file', () => {
	const random = seededRandom(3);
	let text = createRealmFile('Garden');
	let realm = parseRealmFile(text).realm;
	for (let step = 0; step < 2000; step++) {
		const notes = [...realm.notes.values()];
		const note = notes[Math.floor(random() * notes.length)];
		const cell = randomCell(random, 7);
		const kind = random();
		const change =
			!note || (notes.length < 30 && kind < 0.4)
				? placeNote(realm, { path: `${step}.md`, landmark: 'oak' }, cell, '')
				: kind < 0.7
					? moveNote(realm, note.id, cell)
					: kind < 0.9
						? moveIsland(realm, note.on, cell)
						: removeNote(realm, note.id);
		if (!change) continue;
		realm = apply(realm, change);
		text = edit(text, change);
		const saved = parseRealmFile(text).realm;
		assert.deepEqual(
			new Map([...saved.notes].sort()),
			new Map([...realm.notes].sort()),
		);
		assert.deepEqual(
			new Map([...saved.islands].sort()),
			new Map([...realm.islands].sort()),
		);
	}
});

test('an edit leaves other islands and everything else in the canvas alone', () => {
	const text = inCanvas(
		fileWith(['Bees.md', 0, 0], ['Soil.md', 1, 0], ['Sea.md', 5, 5]),
		(canvas) => {
			const bees = cardOf(canvas, 'Bees.md');
			Object.assign(bees, { color: '4', width: 300, x: 50, extra: [1] });
			canvas.nodes.push(
				{ id: 't', type: 'text', x: 9, y: 9, width: 50, height: 50 },
				{ id: 'i', type: 'file', file: 'a.png', x: 0, y: 0, width: 9, height: 9 },
			);
			const to = cardOf(canvas, 'Sea.md').id;
			canvas.edges.push({ id: 'e', fromNode: bees.id, toNode: to });
			canvas.later = { version: 2 };
		},
	);
	const before = JSON.parse(text) as Canvas;
	const { realm } = parseRealmFile(text);
	assert.equal(realm.notes.size, 3);
	const change = updateNote(realm, noteAt(realm, 'Soil.md').id, { why: 'x' });
	const after = JSON.parse(edit(text, change)) as Canvas;
	for (const node of before.nodes) {
		if (node.file === 'Soil.md' || node.label === 'Garden') continue;
		const now = after.nodes.find(({ id }) => id === node.id);
		assert.deepEqual(now, node);
	}
	assert.deepEqual(after.edges, before.edges);
	assert.deepEqual(after.later, before.later);
	const gone = removeNote(realm, noteAt(realm, 'Sea.md').id);
	assert.deepEqual((JSON.parse(edit(text, gone)) as Canvas).edges, []);
});

test('moving a card in Canvas moves its landmark and nobody else', () => {
	const text = inCanvas(
		fileWith(['Bees.md', 0, 0], ['Soil.md', 1, 0], ['Sea.md', 5, 5]),
		(canvas) => {
			Object.assign(cardOf(canvas, 'Soil.md'), { x: 2215, y: 1790 });
		},
	);
	const { realm } = parseRealmFile(text);
	assert.deepEqual(standing(realm, 'Soil.md'), [5, 4]);
	assert.deepEqual(standing(realm, 'Bees.md'), [0, 0]);
	// It is beside the other island now, so it belongs there.
	assert.equal(noteAt(realm, 'Soil.md').on, noteAt(realm, 'Sea.md').on);
	assert.deepEqual(countConflicts(realm), { overlapping: 0, touching: 0 });
});

test('a card dropped on a settled one takes the nearest free space', () => {
	const text = inCanvas(fileWith(['Bees.md', 0, 0]), (canvas) => {
		canvas.nodes.unshift({
			id: 'new',
			type: 'file',
			file: 'Soil.md',
			x: 30,
			y: 10,
			width: 400,
			height: 400,
		});
	});
	const { realm } = parseRealmFile(text);
	assert.deepEqual(standing(realm, 'Bees.md'), [0, 0]);
	assert.notDeepEqual(standing(realm, 'Soil.md'), [0, 0]);
	assert.equal(realm.islands.size, 1);
});

test('notes added in Canvas become landmarks that stay the same', () => {
	const text = inCanvas(fileWith(['Bees.md', 0, 0]), (canvas) => {
		for (const [id, x] of [
			['a', 4400],
			['b', 4840],
			['c', 440],
		] as const) {
			const file = `${id}.md`;
			canvas.nodes.push({
				id,
				type: 'file',
				file,
				x,
				y: 0,
				width: 400,
				height: 400,
			});
		}
	});
	const { realm } = parseRealmFile(text);
	assert.equal(noteAt(realm, 'a.md').on, noteAt(realm, 'b.md').on);
	assert.equal(noteAt(realm, 'c.md').on, noteAt(realm, 'Bees.md').on);
	assert.equal(realm.islands.size, 2);
	const change = updateNote(realm, 'a', { why: 'Near the door' });
	assert.deepEqual(
		parseRealmFile(edit(text, change)).realm,
		apply(realm, change),
	);
});

test('the map survives if another app drops the extra fields', () => {
	const text = inCanvas(
		fileWith(['Bees.md', 0, 0], ['Soil.md', 1, 0], ['Sea.md', 5, 5]),
		(canvas) => {
			delete canvas.archipelago;
			for (const node of canvas.nodes) delete node.archipelago;
		},
	);
	const { realm, folder } = parseRealmFile(text);
	assert.equal(folder, '/');
	assert.equal(realm.islands.size, 2);
	assert.deepEqual(standing(realm, 'Soil.md'), [1, 0]);
	assert.deepEqual(standing(realm, 'Sea.md'), [5, 5]);
});

test('a file that is not a canvas is refused, never overwritten', () => {
	for (const text of ['', '# Notes', '[]', '{"nodes":{}}', '{"nodes":[']) {
		assert.throws(() => parseRealmFile(text), UnreadableRealmError);
		assert.throws(
			() => editRealmFile(text, new Map()),
			UnreadableRealmError,
		);
	}
});

test('undo puts the realm back, one edit at a time', () => {
	const history = new History();
	const start = place(emptyRealm(), 'Bees.md', 0, 0);
	const change = removeNote(start, noteAt(start, 'Bees.md').id);
	assert.ok(change);
	history.record(start, change);
	const result = history.undo(apply(start, change));
	assert.equal(result.kind, 'ready');
	assert.equal(history.undo(start).kind, 'empty');
});

test('undo is refused if another device has changed the same note', () => {
	const history = new History();
	const start = place(emptyRealm(), 'Bees.md', 0, 0);
	const { id, on } = noteAt(start, 'Bees.md');
	const move = moveIsland(start, on, { q: 3, r: 0 });
	assert.ok(move);
	history.record(start, move);
	const moved = apply(start, move);
	const elsewhere = apply(moved, moveIsland(moved, on, { q: 0, r: 9 }));
	assert.equal(history.undo(elsewhere).kind, 'conflict');
	assert.ok(elsewhere.notes.has(id));
});

test('undo is refused if the old space is no longer free', () => {
	const history = new History();
	const start = place(emptyRealm(), 'Bees.md', 0, 0);
	const { on } = noteAt(start, 'Bees.md');
	const move = moveIsland(start, on, { q: 9, r: 0 });
	assert.ok(move);
	history.record(start, move);
	const taken = place(apply(start, move), 'Soil.md', 0, 0);
	assert.equal(history.undo(taken).kind, 'conflict');
});

test('undo still works after a note is renamed', () => {
	const history = new History();
	const start = place(emptyRealm(), 'Bees.md', 0, 0);
	const { on } = noteAt(start, 'Bees.md');
	const move = moveIsland(start, on, { q: 9, r: 0 });
	assert.ok(move);
	history.record(start, move);
	history.followRename('Bees.md', 'Honeybees.md');
	assert.equal(history.undo(apply(start, move)).kind, 'ready');
});
