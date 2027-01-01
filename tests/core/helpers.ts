/** Shared pieces for the unit tests. */

import { applyChange, placeNote } from '../../src/core/edits';
import type { Cell } from '../../src/core/grid';
import type { RandomSource } from '../../src/core/random';
import {
	type Change,
	emptyRealm,
	findByPath,
	type NoteLine,
	type Realm,
} from '../../src/core/realm';

/**
 * Makes random numbers that are the same on every run.
 *
 * Args:
 *   seed: Any whole number.
 *
 * Returns:
 *   A source of randomness.
 */
export function seededRandom(seed: number): RandomSource {
	let state = seed;
	return () => {
		state = (state * 1664525 + 1013904223) % 4294967296;
		return state / 4294967296;
	};
}

/**
 * Places a note, and fails the test if it doesn't fit.
 *
 * Args:
 *   realm: The realm to start from.
 *   path: The note.
 *   q: The cell's east position.
 *   r: The cell's southeast position.
 *
 * Returns:
 *   The new realm.
 */
export function place(realm: Realm, path: string, q: number, r: number): Realm {
	const note = { path, landmark: 'oak' };
	return apply(realm, placeNote(realm, note, { q, r }, 'Garden'));
}

/**
 * Applies a change, and fails the test if there isn't one.
 *
 * Args:
 *   realm: The realm to start from.
 *   change: The change.
 *
 * Returns:
 *   The new realm.
 */
export function apply(realm: Realm, change: Change | null): Realm {
	if (!change) throw new Error('Expected a change.');
	return applyChange(realm, change);
}

/**
 * Builds a realm with one note on each cell.
 *
 * Args:
 *   cells: Where to put notes. They are named `0.md`, `1.md`, and so on.
 *
 * Returns:
 *   The realm.
 */
export function realmWith(...cells: [number, number][]): Realm {
	return cells.reduce(
		(realm, [q, r], index) => place(realm, `${index}.md`, q, r),
		emptyRealm(),
	);
}

/**
 * Finds a placed note, and fails the test if it isn't there.
 *
 * Args:
 *   realm: The realm.
 *   path: The note's path.
 *
 * Returns:
 *   The note.
 */
export function noteAt(realm: Realm, path: string): NoteLine {
	const note = findByPath(realm, path);
	if (!note) throw new Error(`${path} isn't placed.`);
	return note;
}

/**
 * Picks a random cell near the middle of the map.
 *
 * Args:
 *   random: The source of randomness.
 *   radius: The furthest it can be along each axis.
 *
 * Returns:
 *   The cell.
 */
export function randomCell(random: RandomSource, radius: number): Cell {
	const pick = (): number =>
		Math.floor(random() * (radius * 2 + 1)) - radius;
	return { q: pick(), r: pick() };
}
