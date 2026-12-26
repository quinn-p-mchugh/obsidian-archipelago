/**
 * Hexagon grid math. Cells use axial coordinates with a pointy top:
 * `q` runs east, and `r` runs southeast.
 */

/** One hexagon on the grid. */
export interface Cell {
	q: number;
	r: number;
}

const DIRECTIONS: readonly Cell[] = [
	{ q: 1, r: 0 },
	{ q: 1, r: -1 },
	{ q: 0, r: -1 },
	{ q: -1, r: 0 },
	{ q: -1, r: 1 },
	{ q: 0, r: 1 },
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
 * Lists the six cells around a cell.
 *
 * Args:
 *   cell: The cell in the middle.
 *
 * Returns:
 *   Its neighbors.
 */
export function neighborsOf(cell: Cell): Cell[] {
	return DIRECTIONS.map((step) => addCells(cell, step));
}

/**
 * Counts the steps between two cells.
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
	return (Math.abs(q) + Math.abs(r) + Math.abs(q + r)) / 2;
}

/**
 * Finds the cell that contains a fractional position.
 *
 * Args:
 *   q: The east position, which can be a fraction.
 *   r: The southeast position, which can be a fraction.
 *
 * Returns:
 *   The nearest whole cell.
 */
export function roundToCell(q: number, r: number): Cell {
	const s = -q - r;
	let roundQ = Math.round(q);
	let roundR = Math.round(r);
	const roundS = Math.round(s);
	const errorQ = Math.abs(roundQ - q);
	const errorR = Math.abs(roundR - r);
	const errorS = Math.abs(roundS - s);
	if (errorQ > errorR && errorQ > errorS) roundQ = -roundR - roundS;
	else if (errorR > errorS) roundR = -roundQ - roundS;
	// Adding 0 turns -0 into 0, which keeps saved files tidy.
	return { q: roundQ + 0, r: roundR + 0 };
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
		for (let r = -radius; r <= radius; r++) {
			const cell = addCells(center, { q, r });
			if (distanceBetween(center, cell) <= radius) cells.push(cell);
		}
	}
	return cells.sort(
		(a, b) => distanceBetween(center, a) - distanceBetween(center, b),
	);
}
