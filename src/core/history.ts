/** Undo for map edits. It lasts until Obsidian closes. */

import { applyChange, invertChange, renameInLine } from './edits';
import { type Change, countConflicts, type Line, type Realm } from './realm';

/** An edit and its opposite. */
interface Step {
	change: Change;
	inverse: Change;
}

/** What came of trying to undo. */
export type UndoResult =
	| { kind: 'ready'; change: Change }
	| { kind: 'empty' }
	| { kind: 'conflict' };

const MAX_STEPS = 100;

/** Remembers recent edits, so they can be undone in order. */
export class History {
	private steps: Step[] = [];

	/** Whether there is anything to undo. */
	get isEmpty(): boolean {
		return this.steps.length === 0;
	}

	/**
	 * Remembers an edit.
	 *
	 * Args:
	 *   realm: The realm before the edit.
	 *   change: The edit.
	 */
	record(realm: Realm, change: Change): void {
		this.steps.push({ change, inverse: invertChange(realm, change) });
		if (this.steps.length > MAX_STEPS) this.steps.shift();
	}

	/**
	 * Takes back the last edit. An edit that no longer fits, because the
	 * realm changed on another device, is dropped and nothing moves.
	 *
	 * Args:
	 *   realm: The current realm.
	 *
	 * Returns:
	 *   The change to apply, or why there is none.
	 */
	undo(realm: Realm): UndoResult {
		const step = this.steps.pop();
		if (!step) return { kind: 'empty' };
		return canUndo(realm, step)
			? { kind: 'ready', change: step.inverse }
			: { kind: 'conflict' };
	}

	/**
	 * Updates remembered edits after a file is renamed, so undoing an older
	 * edit doesn't bring back the old path.
	 *
	 * Args:
	 *   oldPath: The path before.
	 *   newPath: The path now.
	 */
	followRename(oldPath: string, newPath: string): void {
		const update = (change: Change): Change =>
			new Map(
				[...change].map(([id, line]) => [
					id,
					renameInLine(line, oldPath, newPath),
				]),
			);
		this.steps = this.steps.map(({ change, inverse }) => ({
			change: update(change),
			inverse: update(inverse),
		}));
	}
}

/**
 * Checks that an edit is still the latest word on the lines it touched, and
 * that undoing it wouldn't cover or touch anything.
 *
 * Args:
 *   realm: The current realm.
 *   step: The edit to undo.
 *
 * Returns:
 *   True if it is safe to undo.
 */
function canUndo(realm: Realm, step: Step): boolean {
	const current = (id: string): Line | null =>
		realm.islands.get(id) ?? realm.notes.get(id) ?? null;
	const isUnchanged = [...step.change].every(
		([id, line]) => JSON.stringify(current(id)) === JSON.stringify(line),
	);
	if (!isUnchanged) return false;
	const before = countConflicts(realm);
	const after = countConflicts(applyChange(realm, step.inverse));
	return (
		after.overlapping <= before.overlapping &&
		after.touching <= before.touching
	);
}
