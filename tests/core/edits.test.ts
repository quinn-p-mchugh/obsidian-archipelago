import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	followRename,
	moveIsland,
	moveNote,
	nameIsland,
	placeNote,
	removeNote,
	renameIsland,
} from '../../src/core/edits';
import { cellsWithin } from '../../src/core/grid';
import {
	cellOf,
	checkPlacement,
	countConflicts,
	emptyRealm,
	notesOn,
	type Realm,
} from '../../src/core/realm';
import {
	apply,
	noteAt,
	place,
	randomCell,
	realmWith,
	seededRandom,
} from './helpers';

/** Lists where every note stands, except the ones named. */
function positions(realm: Realm, ...ignored: string[]): Map<string, string> {
	return new Map(
		[...realm.notes.values()]
			.filter(({ note }) => !ignored.includes(note))
			.map((note) => [note.note, JSON.stringify(cellOf(realm, note))]),
	);
}

test('a note in open sea starts an island, and a note beside it joins', () => {
	const realm = realmWith([0, 0], [1, 0]);
	assert.equal(realm.islands.size, 1);
	assert.equal(noteAt(realm, '0.md').on, noteAt(realm, '1.md').on);
});

test('a taken space and a channel both refuse notes', () => {
	const realm = realmWith([0, 0], [2, 0]);
	assert.equal(realm.islands.size, 2);
	assert.equal(checkPlacement(realm, { q: 0, r: 0 }).kind, 'taken');
	assert.equal(checkPlacement(realm, { q: 1, r: 0 }).kind, 'channel');
	const note = { path: 'x.md', landmark: 'oak' };
	assert.equal(placeNote(realm, note, { q: 1, r: 0 }, ''), null);
});

test('islands can not touch at a corner, and notes do not join there', () => {
	const realm = realmWith([0, 0]);
	assert.equal(checkPlacement(realm, { q: 1, r: 1 }).kind, 'corner');
	const two = place(realm, 'far.md', 2, 2);
	assert.equal(checkPlacement(two, { q: 1, r: 1 }).kind, 'channel');
	// Beside one island, but touching a corner of the other.
	const near = place(realm, 'far.md', 2, 1);
	assert.equal(checkPlacement(near, { q: 1, r: 0 }).kind, 'channel');
});

test('moving the last note off an island removes the island', () => {
	const realm = realmWith([0, 0], [5, 0]);
	const { id } = noteAt(realm, '1.md');
	const moved = apply(realm, moveNote(realm, id, { q: 1, r: 0 }));
	assert.equal(moved.islands.size, 1);
});

test('moving a lone note to open sea keeps its island and name', () => {
	const start = realmWith([0, 0]);
	const { id, on } = noteAt(start, '0.md');
	const named = apply(start, renameIsland(start, on, 'Bees'));
	const moved = apply(named, moveNote(named, id, { q: 9, r: 9 }));
	assert.equal(moved.islands.get(on)?.name, 'Bees');
	assert.deepEqual(cellOf(moved, noteAt(moved, '0.md')), { q: 9, r: 9 });
});

test('moving a note away leaves the others where they were', () => {
	const realm = realmWith([0, 0], [1, 0], [2, 0]);
	const { id } = noteAt(realm, '1.md');
	const moved = apply(realm, moveNote(realm, id, { q: 0, r: 8 }));
	assert.deepEqual(positions(moved, '1.md'), positions(realm, '1.md'));
});

test('an island keeps its shape and never lands touching another', () => {
	const realm = realmWith([0, 0], [1, 0], [0, 1], [8, 0], [9, 0]);
	const { on } = noteAt(realm, '0.md');
	const moved = apply(realm, moveIsland(realm, on, { q: 8, r: 0 }));
	assert.deepEqual(countConflicts(moved), { overlapping: 0, touching: 0 });
	assert.deepEqual(
		notesOn(moved, on).map(({ at }) => at),
		notesOn(realm, on).map(({ at }) => at),
	);
	assert.equal(positions(moved).get('3.md'), positions(realm).get('3.md'));
});

test('a surrounded island can take a note after it is moved', () => {
	// A ring of separate islands surrounds the one in the middle.
	let realm = realmWith([0, 0]);
	const ring = cellsWithin({ q: 0, r: 0 }, 2).slice(5);
	ring.filter((_, index) => index >= 0).forEach(({ q, r }, index) => {
		if (checkPlacement(realm, { q, r }).kind === 'new') {
			realm = place(realm, `ring-${index}.md`, q, r);
		}
	});
	const middle = noteAt(realm, '0.md').on;
	const moved = apply(realm, moveIsland(realm, middle, { q: 0, r: 14 }));
	const { q, r } = cellOf(moved, noteAt(moved, '0.md'));
	assert.equal(checkPlacement(moved, { q: q + 1, r }).kind, 'join');
});

test('removing a note takes away only that note', () => {
	const realm = realmWith([0, 0], [1, 0]);
	const { id } = noteAt(realm, '0.md');
	const after = apply(realm, removeNote(realm, id));
	assert.equal(after.notes.size, 1);
	assert.equal(after.islands.size, 1);
});

test('renaming a file or folder keeps every landmark in place', () => {
	const start = place(emptyRealm(), 'Garden/Bees.md', 0, 0);
	const realm = place(start, 'Gardening/Soil.md', 1, 0);
	const moved = apply(realm, followRename(realm, 'Garden', 'Yard'));
	assert.ok(noteAt(moved, 'Yard/Bees.md'));
	assert.ok(noteAt(moved, 'Gardening/Soil.md'));
	assert.deepEqual(
		[...positions(moved).values()],
		[...positions(realm).values()],
	);
});

test('new islands get names that are not taken', () => {
	const realm = realmWith([0, 0]);
	assert.equal(nameIsland(realm, 'Garden'), 'Island 2');
	assert.equal(nameIsland(realm, 'Kitchen'), 'Kitchen');
});

test('2,000 random edits never break a rule or move another note', () => {
	const random = seededRandom(7);
	let realm = emptyRealm();
	for (let step = 0; step < 2000; step++) {
		const notes = [...realm.notes.values()];
		const note = notes[Math.floor(random() * notes.length)];
		const cell = randomCell(random, 9);
		const kind = random();
		const path = `${step}.md`;
		const isPlacing = !note || (notes.length < 60 && kind < 0.4);
		const change = isPlacing
			? placeNote(realm, { path, landmark: 'oak' }, cell, '')
			: kind < 0.7
				? moveNote(realm, note.id, cell)
				: kind < 0.9
					? moveIsland(realm, note.on, cell)
					: removeNote(realm, note.id);
		if (!change) continue;
		const next = apply(realm, change);
		assert.deepEqual(countConflicts(next), { overlapping: 0, touching: 0 });
		const isIslandMove = kind >= 0.7 && kind < 0.9 && !isPlacing;
		const touched = notes
			.filter(({ id, on }) =>
				isIslandMove ? on === note?.on : id === note?.id,
			)
			.map((moved) => moved.note);
		assert.deepEqual(
			positions(next, path, ...(isPlacing ? [] : touched)),
			positions(realm, ...(isPlacing ? [] : touched)),
		);
		realm = next;
	}
	assert.ok(realm.notes.size > 10);
});
