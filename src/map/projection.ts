/** Converts between grid cells and flat map coordinates. */

import { type Cell, roundToCell } from '../core/grid';

/** A position on the map or the screen. */
export interface Point {
	x: number;
	y: number;
}

/**
 * The width and height of a tile's top, in image pixels. Tiles are twice as
 * wide as they are tall, like most isometric art. These follow from the camera
 * in tools/art/render.html, so change both together.
 */
export const TILE_WIDTH = 240;
export const TILE_HEIGHT = 120;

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
	return { x: (TILE_WIDTH / 2) * (q - r), y: (TILE_HEIGHT / 2) * (q + r) };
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
	const across = x / TILE_WIDTH;
	const down = y / TILE_HEIGHT;
	return roundToCell(down + across, down - across);
}

/**
 * Lists the corners of a cell's top, going clockwise from the top.
 *
 * Args:
 *   center: The middle of the cell.
 *   scale: How large to draw it, where 1 fills the cell.
 *
 * Returns:
 *   Four map positions.
 */
export function tileCorners(center: Point, scale: number): Point[] {
	const halfWidth = (TILE_WIDTH / 2) * scale;
	const halfHeight = (TILE_HEIGHT / 2) * scale;
	return [
		{ x: center.x, y: center.y - halfHeight },
		{ x: center.x + halfWidth, y: center.y },
		{ x: center.x, y: center.y + halfHeight },
		{ x: center.x - halfWidth, y: center.y },
	];
}
