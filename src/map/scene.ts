/** What the map should show right now. */

import type { Cell } from '../core/grid';
import type { Realm } from '../core/realm';

/** Something picked up and following the pointer. */
export type Dragged =
	| { kind: 'note'; id: string }
	| { kind: 'island'; id: string; grabbedAt: Cell; step: Cell | null };

/** Everything the painter needs to know. */
export interface Scene {
	realm: Realm;
	/** Note titles by note ID. */
	titles: ReadonlyMap<string, string>;
	/** IDs of notes whose file can't be found. */
	missing: ReadonlySet<string>;
	/** Off during walks, so the answers don't show. */
	areTitlesShown: boolean;
	/** Free cells to outline. */
	outlined: readonly Cell[];
	/** The landmark to point out. */
	highlightedId: string | null;
	selectedNoteId: string | null;
	selectedIslandId: string | null;
	/** The landmark that shows under the mouse while placing. */
	heldLandmark: string | null;
}

/** What is under a point on the map. */
export interface Hit {
	cell: Cell;
	/** The note whose landmark or tile is there. */
	noteId: string | null;
	/** The island whose name is there. */
	islandId: string | null;
}
