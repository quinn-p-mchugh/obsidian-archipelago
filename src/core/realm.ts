/** What a realm contains, and questions you can ask about it. */

import {
	addCells,
	type Cell,
	cellKey,
	cellsWithin,
	cornersOf,
	neighborsOf,
	subtractCells,
} from './grid';

/** A cell as it is saved: `[q, r]`. */
export type SavedCell = [number, number];

/** A named group of notes. `at` is where its own [0, 0] sits in the realm. */
export interface IslandLine {
	island: string;
	name: string;
	at: SavedCell;
}

/** A placed note. `at` is relative to the island named in `on`. */
export interface NoteLine {
	id: string;
	note: string;
	on: string;
	at: SavedCell;
	landmark: string;
	why?: string;
}

/** An island or a placed note. */
export type Line = IslandLine | NoteLine;

/** Every island and placed note, by ID. */
export interface Realm {
	islands: ReadonlyMap<string, IslandLine>;
	notes: ReadonlyMap<string, NoteLine>;
}

/** New values by ID. `null` means it is removed. */
export type Change = ReadonlyMap<string, Line | null>;

/** What would happen if a note were put on a cell. */
export type Placement =
	| { kind: 'join'; islandId: string }
	| { kind: 'new' }
	| { kind: 'taken' }
	| { kind: 'channel' }
	| { kind: 'corner' };

/** How far to look for open sea when an island is dropped somewhere tight. */
const SNAP_RADIUS = 12;

/**
 * Tells island lines and note lines apart.
 *
 * Args:
 *   line: The line to check.
 *
 * Returns:
 *   True if the line describes an island.
 */
export function isIslandLine(line: Line): line is IslandLine {
	return 'island' in line;
}

/**
 * Creates a realm with nothing in it.
 *
 * Returns:
 *   An empty realm.
 */
export function emptyRealm(): Realm {
	return { islands: new Map(), notes: new Map() };
}

/**
 * Turns a saved cell into a cell.
 *
 * Args:
 *   saved: The pair from the file.
 *
 * Returns:
 *   The same cell with named parts.
 */
export function fromSaved([q, r]: SavedCell): Cell {
	return { q, r };
}

/**
 * Turns a cell into the form used in the file.
 *
 * Args:
 *   cell: The cell to save.
 *
 * Returns:
 *   A pair of numbers.
 */
export function toSaved(cell: Cell): SavedCell {
	return [cell.q, cell.r];
}

/**
 * Finds where a note stands in the realm.
 *
 * Args:
 *   realm: The realm that holds the note.
 *   note: The note to find.
 *
 * Returns:
 *   Its cell in the realm.
 */
export function cellOf(realm: Realm, note: NoteLine): Cell {
	const island = realm.islands.get(note.on);
	const start = island ? fromSaved(island.at) : { q: 0, r: 0 };
	return addCells(start, fromSaved(note.at));
}

/**
 * Lists the notes on one island.
 *
 * Args:
 *   realm: The realm to search.
 *   islandId: The island's ID.
 *
 * Returns:
 *   Its notes.
 */
export function notesOn(realm: Realm, islandId: string): NoteLine[] {
	return [...realm.notes.values()].filter((note) => note.on === islandId);
}

/**
 * Finds the note that is placed for a file.
 *
 * Args:
 *   realm: The realm to search.
 *   path: The file's path in the vault.
 *
 * Returns:
 *   The placed note, or undefined.
 */
export function findByPath(realm: Realm, path: string): NoteLine | undefined {
	return [...realm.notes.values()].find((note) => note.note === path);
}

/**
 * Indexes the notes in a realm by where they stand.
 *
 * Args:
 *   realm: The realm to index.
 *   isIgnored: Says which notes to leave out, such as one being moved.
 *
 * Returns:
 *   Notes by cell key.
 */
export function indexByCell(
	realm: Realm,
	isIgnored: (note: NoteLine) => boolean = () => false,
): Map<string, NoteLine> {
	const index = new Map<string, NoteLine>();
	for (const note of realm.notes.values()) {
		if (!isIgnored(note)) index.set(cellKey(cellOf(realm, note)), note);
	}
	return index;
}

/**
 * Lists the islands that have a note on any of some cells.
 *
 * Args:
 *   index: Notes by cell key.
 *   cells: The cells to check.
 *
 * Returns:
 *   The IDs of the islands, without repeats.
 */
function islandsOn(index: Map<string, NoteLine>, cells: Cell[]): string[] {
	const ids = cells.flatMap((cell) => index.get(cellKey(cell))?.on ?? []);
	return [...new Set(ids)];
}

/**
 * Lists the islands that touch a cell, including at its corners.
 *
 * Args:
 *   index: Notes by cell key.
 *   cell: The cell to look around.
 *
 * Returns:
 *   The IDs of the islands, without repeats.
 */
function islandsTouching(index: Map<string, NoteLine>, cell: Cell): string[] {
	return islandsOn(index, [...neighborsOf(cell), ...cornersOf(cell)]);
}

/**
 * Works out what putting a note on a cell would do.
 *
 * Args:
 *   realm: The current realm.
 *   cell: The cell to check.
 *   movingId: The note being moved, if it is already placed.
 *
 * Returns:
 *   Whether the note would join an island, start one, or not fit.
 */
export function checkPlacement(
	realm: Realm,
	cell: Cell,
	movingId?: string,
): Placement {
	const index = indexByCell(realm, (note) => note.id === movingId);
	return placementIn(index, cell);
}

/**
 * Works out what putting a note on a cell would do, using a ready index. A
 * note joins an island across a side. Islands can't touch, even at a corner.
 *
 * Args:
 *   index: Notes by cell key.
 *   cell: The cell to check.
 *
 * Returns:
 *   Whether the note would join an island, start one, or not fit.
 */
function placementIn(index: Map<string, NoteLine>, cell: Cell): Placement {
	if (index.has(cellKey(cell))) return { kind: 'taken' };
	const [beside] = islandsOn(index, neighborsOf(cell));
	const touching = islandsTouching(index, cell);
	if (touching.length > 1) return { kind: 'channel' };
	if (beside !== undefined) return { kind: 'join', islandId: beside };
	return { kind: touching.length ? 'corner' : 'new' };
}

/**
 * Lists the free cells where a note would join an island.
 *
 * Args:
 *   realm: The current realm.
 *   movingId: The note being moved, if it is already placed.
 *
 * Returns:
 *   The cells to outline.
 */
export function joinableCells(realm: Realm, movingId?: string): Cell[] {
	const index = indexByCell(realm, (note) => note.id === movingId);
	const found = new Map<string, Cell>();
	for (const note of index.values()) {
		for (const cell of neighborsOf(cellOf(realm, note))) {
			if (placementIn(index, cell).kind === 'join') {
				found.set(cellKey(cell), cell);
			}
		}
	}
	return [...found.values()];
}

/**
 * Checks whether an island could sit somewhere without touching another.
 *
 * Args:
 *   others: Notes on every other island, by cell key.
 *   cells: The cells the island would cover.
 *
 * Returns:
 *   True if it fits.
 */
function hasRoom(others: Map<string, NoteLine>, cells: Cell[]): boolean {
	return cells.every((cell) => placementIn(others, cell).kind === 'new');
}

/**
 * Finds the closest place an island can go to where it was dropped.
 *
 * Args:
 *   realm: The current realm.
 *   islandId: The island being moved.
 *   step: How far it was dragged.
 *
 * Returns:
 *   The nearest step that leaves a channel, or null if there is none nearby.
 */
export function fitIslandMove(
	realm: Realm,
	islandId: string,
	step: Cell,
): Cell | null {
	const cells = notesOn(realm, islandId).map((note) => cellOf(realm, note));
	const others = indexByCell(realm, (note) => note.on === islandId);
	const fits = (candidate: Cell): boolean =>
		hasRoom(
			others,
			cells.map((cell) => addCells(cell, candidate)),
		);
	return cellsWithin(step, SNAP_RADIUS).find(fits) ?? null;
}

/**
 * Lists every place where the realm breaks its own rules. This can only
 * happen if the file was edited by hand or merged from two devices.
 *
 * Args:
 *   realm: The realm to check.
 *
 * Returns:
 *   How many notes share a cell, and how many touch another island.
 */
export function countConflicts(realm: Realm): {
	overlapping: number;
	touching: number;
} {
	const index = indexByCell(realm);
	let touching = 0;
	for (const note of index.values()) {
		const nearby = islandsTouching(index, cellOf(realm, note));
		if (nearby.some((islandId) => islandId !== note.on)) touching++;
	}
	return { overlapping: realm.notes.size - index.size, touching };
}

/**
 * Finds a note's position relative to an island.
 *
 * Args:
 *   island: The island it will belong to.
 *   cell: Where the note stands in the realm.
 *
 * Returns:
 *   The position to save.
 */
export function relativeTo(island: IslandLine, cell: Cell): SavedCell {
	return toSaved(subtractCells(cell, fromSaved(island.at)));
}
