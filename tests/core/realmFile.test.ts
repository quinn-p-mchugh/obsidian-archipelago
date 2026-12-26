import assert from 'node:assert/strict';
import { test } from 'node:test';
import { moveIsland, placeNote, removeNote } from '../../src/core/edits';
import { History } from '../../src/core/history';
import {
	createRealmFile,
	editRealmFile,
	parseRealmFile,
	UnreadableRealmError,
} from '../../src/core/realmFile';
import { type Change, emptyRealm } from '../../src/core/realm';
import { apply, noteAt, place } from './helpers';

/** Applies a change to text, and fails the test if there isn't one. */
function edit(text: string, change: Change | null): string {
	assert.ok(change);
	return editRealmFile(text, change);
}

/** Writes a file with two notes on one island. */
function sampleFile(): string {
	let text = createRealmFile('Garden');
	for (const [path, q] of [
		['Bees.md', 0],
		['Soil.md', 1],
	] as const) {
		const { realm } = parseRealmFile(text);
		const note = { path, landmark: 'oak' };
		text = edit(text, placeNote(realm, note, { q, r: 0 }, 'Garden'));
	}
	return text;
}

test('a new file has an empty map and names its folder', () => {
	const text = createRealmFile('Notes: "odd" name');
	assert.equal(parseRealmFile(text).realm.notes.size, 0);
	assert.match(text, /folders: \["Notes: \\"odd\\" name"\]/);
});

test('saved notes are read back the same', () => {
	const { realm, badLines } = parseRealmFile(sampleFile());
	assert.equal(realm.notes.size, 2);
	assert.equal(noteAt(realm, 'Soil.md').on, noteAt(realm, 'Bees.md').on);
	assert.deepEqual(badLines, []);
});

test('moving an island changes one line of the file', () => {
	const before = sampleFile();
	const { realm } = parseRealmFile(before);
	const { on } = noteAt(realm, 'Bees.md');
	const after = edit(before, moveIsland(realm, on, { q: 4, r: 4 }));
	const old = before.split('\n');
	const changed = after.split('\n').filter((line, i) => line !== old[i]);
	assert.equal(changed.length, 1);
});

test('unreadable lines, unknown fields, and other text are kept', () => {
	const start = sampleFile()
		.replace('"landmark":"oak"', '"landmark":"oak","height":3')
		.replace('```archipelago\n', '```archipelago\nnot json\n');
	const text = `${start}\nMy own words.\n`;
	const { realm, badLines } = parseRealmFile(text);
	assert.deepEqual(badLines, [8]);
	const { on } = noteAt(realm, 'Bees.md');
	const after = edit(text, moveIsland(realm, on, { q: 4, r: 4 }));
	assert.match(after, /not json/);
	assert.match(after, /"height":3/);
	assert.match(after, /My own words\./);
});

test('a note whose island is gone is reported, not lost', () => {
	const text = sampleFile()
		.split('\n')
		.filter((line) => !line.startsWith('{"island"'))
		.join('\n');
	const { realm, badLines } = parseRealmFile(text);
	assert.equal(realm.notes.size, 0);
	assert.equal(badLines.length, 2);
});

test('a file with no map in it is refused, never overwritten', () => {
	for (const text of ['', '# Notes', '```archipelago\n{"island":"a"}']) {
		assert.throws(() => parseRealmFile(text), UnreadableRealmError);
		assert.throws(
			() => editRealmFile(text, new Map()),
			UnreadableRealmError,
		);
	}
});

test('Windows line endings are kept', () => {
	const text = sampleFile().replaceAll('\n', '\r\n');
	const { realm } = parseRealmFile(text);
	const { on } = noteAt(realm, 'Bees.md');
	const after = edit(text, moveIsland(realm, on, { q: 4, r: 4 }));
	assert.doesNotMatch(after, /[^\r]\n/);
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
