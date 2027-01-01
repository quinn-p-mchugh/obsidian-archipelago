/**
 * Square grid math. The map is drawn at an angle, so `q` runs down to the
 * right, and `r` runs down to the left.
 */

/** One square on the grid. */
export interface Cell {
	q: number;
	r: number;
}

const SIDES: readonly Cell[] = [
	{ q: 1, r: 0 },
	{ q: 0, r: 1 },
	{ q: -1, r: 0 },
	{ q: 0, r: -1 },
];

const CORNERS: readonly Cell[] = [
	{ q: 1, r: 1 },
	{ q: -1, r: 1 },
	{ q: -1, r: -1 },
	{ q: 1, r: -1 },
];

/**
 * Turns a cell into text, for use as a map key.
 *
 * Args:
 *   cell: The cell to describe.
 *
 * Returns:
 *   A string that is the same for equal cells.
 */
export function cellKey(cell: Cell): string {
	return `${cell.q},${cell.r}`;
}

/**
 * Adds two cells.
 *
 * Args:
 *   a: The first cell.
 *   b: The cell to add.
 *
 * Returns:
 *   The sum, as a new cell.
 */
export function addCells(a: Cell, b: Cell): Cell {
	return { q: a.q + b.q, r: a.r + b.r };
}

/**
 * Subtracts one cell from another.
 *
 * Args:
 *   a: The cell to subtract from.
 *   b: The cell to subtract.
 *
 * Returns:
 *   The step that leads from `b` to `a`.
 */
export function subtractCells(a: Cell, b: Cell): Cell {
	return { q: a.q - b.q, r: a.r - b.r };
}

/**
 * Lists the four cells that share a side with a cell.
 *
 * Args:
 *   cell: The cell in the middle.
 *
 * Returns:
 *   Its neighbors.
 */
export function neighborsOf(cell: Cell): Cell[] {
	return SIDES.map((step) => addCells(cell, step));
}

/**
 * Lists the four cells that touch a cell only at a corner.
 *
 * Args:
 *   cell: The cell in the middle.
 *
 * Returns:
 *   The cells at its corners.
 */
export function cornersOf(cell: Cell): Cell[] {
	return CORNERS.map((step) => addCells(cell, step));
}

/**
 * Checks whether two cells share a side or a corner.
 *
 * Args:
 *   a: The first cell.
 *   b: The second cell.
 *
 * Returns:
 *   True if they touch. A cell doesn't touch itself.
 */
export function areTouching(a: Cell, b: Cell): boolean {
	const { q, r } = subtractCells(a, b);
	return Math.max(Math.abs(q), Math.abs(r)) === 1;
}

/**
 * Counts the steps between two cells, moving only across sides.
 *
 * Args:
 *   a: The first cell.
 *   b: The second cell.
 *
 * Returns:
 *   The number of steps, or 0 for the same cell.
 */
export function distanceBetween(a: Cell, b: Cell): number {
	const { q, r } = subtractCells(a, b);
	return Math.abs(q) + Math.abs(r);
}

/**
 * Finds the cell that contains a fractional position.
 *
 * Args:
 *   q: The position along `q`, which can be a fraction.
 *   r: The position along `r`, which can be a fraction.
 *
 * Returns:
 *   The nearest whole cell.
 */
export function roundToCell(q: number, r: number): Cell {
	// Adding 0 turns -0 into 0, which keeps saved files tidy.
	return { q: Math.round(q) + 0, r: Math.round(r) + 0 };
}

/**
 * Lists the cells within a number of steps, nearest first.
 *
 * Args:
 *   center: The cell to start from.
 *   radius: The largest distance to include.
 *
 * Returns:
 *   The cells, including the center.
 */
export function cellsWithin(center: Cell, radius: number): Cell[] {
	const cells: Cell[] = [];
	for (let q = -radius; q <= radius; q++) {
		const room = radius - Math.abs(q);
		for (let r = -room; r <= room; r++) {
			cells.push(addCells(center, { q, r }));
		}
	}
	return cells.sort(
		(a, b) => distanceBetween(center, a) - distanceBetween(center, b),
	);
}
