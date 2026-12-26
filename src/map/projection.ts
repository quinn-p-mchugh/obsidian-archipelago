/** Converts between grid cells and flat map coordinates. */

import { type Cell, roundToCell } from '../core/hex';

/** A position on the map or the screen. */
export interface Point {
	x: number;
	y: number;
}

/**
 * The distance between neighboring tiles, in image pixels. These follow from
 * the camera in tools/art/render.html, so change both together.
 */
export const COLUMN_WIDTH = 192;
export const ROW_HEIGHT = 111.26;

/**
 * Finds the middle of a cell on the map.
 *
 * Args:
 *   cell: The cell.
 *
 * Returns:
 *   Its map position.
 */
export function cellToMap({ q, r }: Cell): Point {
	return { x: COLUMN_WIDTH * (q + r / 2), y: ROW_HEIGHT * r };
}

/**
 * Finds the cell at a map position.
 *
 * Args:
 *   point: The map position.
 *
 * Returns:
 *   The cell that contains it.
 */
export function mapToCell({ x, y }: Point): Cell {
	const r = y / ROW_HEIGHT;
	return roundToCell(x / COLUMN_WIDTH - r / 2, r);
}

/**
 * Lists the corners of a cell's top, going clockwise from the top.
 *
 * Args:
 *   center: The middle of the cell.
 *   scale: How large to draw it, where 1 fills the cell.
 *
 * Returns:
 *   Six map positions.
 */
export function hexCorners(center: Point, scale: number): Point[] {
	const halfWidth = (COLUMN_WIDTH / 2) * scale;
	const tall = ((ROW_HEIGHT * 2) / 3) * scale;
	return [
		{ x: center.x, y: center.y - tall },
		{ x: center.x + halfWidth, y: center.y - tall / 2 },
		{ x: center.x + halfWidth, y: center.y + tall / 2 },
		{ x: center.x, y: center.y + tall },
		{ x: center.x - halfWidth, y: center.y + tall / 2 },
		{ x: center.x - halfWidth, y: center.y - tall / 2 },
	];
}
