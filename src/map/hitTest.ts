/** Finds what is drawn at a point. */

import { ANCHOR } from '../art/fit';
import { type ImageSet, RUIN } from '../art/images';
import { cellKey } from '../core/grid';
import { cellOf, indexByCell } from '../core/realm';
import type { Box } from './painter';
import { cellToMap, mapToCell, type Point } from './projection';
import type { Scene } from './scene';

/**
 * Finds the island name at a point.
 *
 * Args:
 *   boxes: Where each name was drawn, by island ID.
 *   point: The screen position.
 *
 * Returns:
 *   The island's ID, or null.
 */
export function findName(
	boxes: ReadonlyMap<string, Box>,
	{ x, y }: Point,
): string | null {
	for (const [id, { left, top, width, height }] of boxes) {
		const isInside =
			x >= left && x <= left + width && y >= top && y <= top + height;
		if (isInside) return id;
	}
	return null;
}

/**
 * Finds the front landmark drawn at a point.
 *
 * Args:
 *   scene: What the map shows.
 *   images: The pictures.
 *   point: The map position.
 *
 * Returns:
 *   The note's ID, or null if only ground or sea is there.
 */
function findLandmark(
	scene: Scene,
	images: ImageSet,
	point: Point,
): string | null {
	const { realm, missing } = scene;
	let best: { id: string; y: number } | null = null;
	for (const note of realm.notes.values()) {
		const center = cellToMap(cellOf(realm, note));
		if (best && center.y <= best.y) continue;
		const name = missing.has(note.id) ? RUIN : note.landmark;
		const x = point.x - center.x + ANCHOR.x;
		const y = point.y - center.y + ANCHOR.y;
		if (images.isSolid(name, x, y)) best = { id: note.id, y: center.y };
	}
	return best?.id ?? null;
}

/**
 * Finds the note at a point. A tall landmark counts wherever it is drawn, not
 * only on its own tile.
 *
 * Args:
 *   scene: What the map shows.
 *   images: The pictures.
 *   point: The map position.
 *
 * Returns:
 *   The note's ID, or null.
 */
export function findNoteAt(
	scene: Scene,
	images: ImageSet,
	point: Point,
): string | null {
	const landmark = findLandmark(scene, images, point);
	if (landmark) return landmark;
	const cell = cellKey(mapToCell(point));
	return indexByCell(scene.realm).get(cell)?.id ?? null;
}
