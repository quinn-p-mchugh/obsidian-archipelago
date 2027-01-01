/**
 * Every way a realm can be edited. Each function returns a `Change` and
 * leaves the realm it was given alone.
 */

import { addCells, type Cell } from './grid';
import { createId } from './random';
import {
	type Change,
	checkPlacement,
	fitIslandMove,
	fromSaved,
	isIslandLine,
	type IslandLine,
	type Line,
	type NoteLine,
	notesOn,
	type Realm,
	relativeTo,
	toSaved,
} from './realm';

/** A note that is about to be placed. */
export interface NewNote {
	path: string;
	landmark: string;
	why?: string;
}

/**
 * Applies a change to a realm.
 *
 * Args:
 *   realm: The realm to start from. It is not changed.
 *   change: The lines to add, replace, or remove.
 *
 * Returns:
 *   A new realm.
 */
export function applyChange(realm: Realm, change: Change): Realm {
	const islands = new Map(realm.islands);
	const notes = new Map(realm.notes);
	for (const [id, line] of change) {
		if (!line) {
			islands.delete(id);
			notes.delete(id);
		} else if (isIslandLine(line)) islands.set(id, line);
		else notes.set(id, line);
	}
	return { islands, notes };
}

/**
 * Finds the change that would put things back.
 *
 * Args:
 *   realm: The realm before the change.
 *   change: The change about to be made.
 *
 * Returns:
 *   The opposite change.
 */
export function invertChange(realm: Realm, change: Change): Change {
	const before = (id: string): Line | null =>
		realm.islands.get(id) ?? realm.notes.get(id) ?? null;
	return new Map([...change.keys()].map((id) => [id, before(id)]));
}

/**
 * Picks a name for a new island.
 *
 * Args:
 *   realm: The current realm.
 *   preferred: The name to use if no island has it yet.
 *
 * Returns:
 *   A name that isn't taken.
 */
export function nameIsland(realm: Realm, preferred: string): string {
	const taken = new Set([...realm.islands.values()].map(({ name }) => name));
	if (preferred && !taken.has(preferred)) return preferred;
	let number = realm.islands.size + 1;
	while (taken.has(`Island ${number}`)) number++;
	return `Island ${number}`;
}

/**
 * Finds the island a note would belong to on a cell, or makes one.
 *
 * Args:
 *   realm: The current realm.
 *   cell: Where the note will go.
 *   islandName: The name to use for a new island.
 *   movingId: The note being moved, if it is already placed.
 *
 * Returns:
 *   The island, or null if the note doesn't fit there.
 */
function islandFor(
	realm: Realm,
	cell: Cell,
	islandName: string,
	movingId?: string,
): IslandLine | null {
	const placement = checkPlacement(realm, cell, movingId);
	if (placement.kind === 'join') {
		return realm.islands.get(placement.islandId) ?? null;
	}
	if (placement.kind !== 'new') return null;
	const name = nameIsland(realm, islandName);
	return { island: createId(), name, at: toSaved(cell) };
}

/**
 * Places a note for the first time.
 *
 * Args:
 *   realm: The current realm.
 *   note: The note to place.
 *   cell: Where to put it.
 *   islandName: The name to use if this starts an island.
 *
 * Returns:
 *   The change, or null if the note doesn't fit there.
 */
export function placeNote(
	realm: Realm,
	note: NewNote,
	cell: Cell,
	islandName: string,
): Change | null {
	const island = islandFor(realm, cell, islandName);
	if (!island) return null;
	const line: NoteLine = {
		id: createId(),
		note: note.path,
		on: island.island,
		at: relativeTo(island, cell),
		landmark: note.landmark,
		...(note.why ? { why: note.why } : {}),
	};
	const change = new Map<string, Line | null>([[line.id, line]]);
	if (!realm.islands.has(island.island)) change.set(island.island, island);
	return change;
}

/**
 * Removes an island from a change's result if its last note is leaving.
 *
 * Args:
 *   realm: The realm before the change.
 *   note: The note that is leaving.
 *   change: The change to add to.
 */
function removeIfEmpty(
	realm: Realm,
	note: NoteLine,
	change: Map<string, Line | null>,
): void {
	if (notesOn(realm, note.on).length === 1) change.set(note.on, null);
}

/**
 * Moves a placed note.
 *
 * Args:
 *   realm: The current realm.
 *   noteId: The note to move.
 *   cell: Where to put it.
 *
 * Returns:
 *   The change, or null if the note doesn't fit there.
 */
export function moveNote(
	realm: Realm,
	noteId: string,
	cell: Cell,
): Change | null {
	const note = realm.notes.get(noteId);
	if (!note) return null;
	const isAlone = notesOn(realm, note.on).length === 1;
	const placement = checkPlacement(realm, cell, noteId);
	const oldIsland = realm.islands.get(note.on);
	if (isAlone && oldIsland && placement.kind === 'new') {
		// The whole island is moving, so it keeps its name.
		const at = toSaved({
			q: cell.q - note.at[0],
			r: cell.r - note.at[1],
		});
		return new Map([[note.on, { ...oldIsland, at }]]);
	}
	const island = islandFor(realm, cell, '', noteId);
	if (!island) return null;
	const moved = {
		...note,
		on: island.island,
		at: relativeTo(island, cell),
	};
	const change = new Map<string, Line | null>([[noteId, moved]]);
	if (!realm.islands.has(island.island)) change.set(island.island, island);
	if (island.island !== note.on) removeIfEmpty(realm, note, change);
	return change;
}

/**
 * Moves an island without changing its shape.
 *
 * Args:
 *   realm: The current realm.
 *   islandId: The island to move.
 *   step: How far to move it.
 *
 * Returns:
 *   The change, or null if there is no room nearby.
 */
export function moveIsland(
	realm: Realm,
	islandId: string,
	step: Cell,
): Change | null {
	const island = realm.islands.get(islandId);
	const fitted = fitIslandMove(realm, islandId, step);
	if (!island || !fitted) return null;
	const at = toSaved(addCells(fromSaved(island.at), fitted));
	return new Map([[islandId, { ...island, at }]]);
}

/**
 * Renames an island.
 *
 * Args:
 *   realm: The current realm.
 *   islandId: The island to rename.
 *   name: The new name. Blank names are ignored.
 *
 * Returns:
 *   The change, or null if there is nothing to do.
 */
export function renameIsland(
	realm: Realm,
	islandId: string,
	name: string,
): Change | null {
	const island = realm.islands.get(islandId);
	const trimmed = name.trim();
	if (!island || !trimmed || trimmed === island.name) return null;
	return new Map([[islandId, { ...island, name: trimmed }]]);
}

/**
 * Changes a placed note's landmark or "why here" line.
 *
 * Args:
 *   realm: The current realm.
 *   noteId: The note to change.
 *   values: The new values.
 *
 * Returns:
 *   The change, or null if the note isn't placed.
 */
export function updateNote(
	realm: Realm,
	noteId: string,
	values: Partial<Pick<NoteLine, 'landmark' | 'why'>>,
): Change | null {
	const note = realm.notes.get(noteId);
	return note ? new Map([[noteId, { ...note, ...values }]]) : null;
}

/**
 * Takes a note off the map. Its file is not touched.
 *
 * Args:
 *   realm: The current realm.
 *   noteId: The note to remove.
 *
 * Returns:
 *   The change, or null if the note isn't placed.
 */
export function removeNote(realm: Realm, noteId: string): Change | null {
	const note = realm.notes.get(noteId);
	if (!note) return null;
	const change = new Map<string, Line | null>([[noteId, null]]);
	removeIfEmpty(realm, note, change);
	return change;
}

/**
 * Works out a path after a file or folder is renamed.
 *
 * Args:
 *   path: The path to update.
 *   oldPath: What was renamed.
 *   newPath: Its new path.
 *
 * Returns:
 *   The new path, or the same one if it isn't affected.
 */
export function renamedPath(
	path: string,
	oldPath: string,
	newPath: string,
): string {
	if (path === oldPath) return newPath;
	if (path.startsWith(`${oldPath}/`)) {
		return newPath + path.slice(oldPath.length);
	}
	return path;
}

/**
 * Updates a line after a file or folder is renamed.
 *
 * Args:
 *   line: The line to update.
 *   oldPath: What was renamed.
 *   newPath: Its new path.
 *
 * Returns:
 *   A new line, or the same one if it isn't affected.
 */
export function renameInLine<T extends Line | null>(
	line: T,
	oldPath: string,
	newPath: string,
): T {
	if (!line || isIslandLine(line)) return line;
	const note = renamedPath(line.note, oldPath, newPath);
	return note === line.note ? line : { ...line, note };
}

/**
 * Follows a renamed or moved file. No landmark moves.
 *
 * Args:
 *   realm: The current realm.
 *   oldPath: The path of the file or folder before.
 *   newPath: Its path now.
 *
 * Returns:
 *   The change, which is empty if no placed note is affected.
 */
export function followRename(
	realm: Realm,
	oldPath: string,
	newPath: string,
): Change {
	const change = new Map<string, Line>();
	for (const note of realm.notes.values()) {
		const renamed = renameInLine(note, oldPath, newPath);
		if (renamed !== note) change.set(note.id, renamed);
	}
	return change;
}

/**
 * Follows a renamed or moved picture in the art folder.
 *
 * Args:
 *   realm: The current realm.
 *   oldId: The landmark, or the start of it for a folder, before.
 *   newId: The same part now.
 *
 * Returns:
 *   The change, which is empty if no placed note uses it.
 */
export function followPicture(
	realm: Realm,
	oldId: string,
	newId: string,
): Change {
	const change = new Map<string, Line>();
	for (const note of realm.notes.values()) {
		const landmark = renamedPath(note.landmark, oldId, newId);
		if (landmark !== note.landmark) {
			change.set(note.id, { ...note, landmark });
		}
	}
	return change;
}
