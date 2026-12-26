/** The landmarks you can choose from. */

import { pickOne, type RandomSource } from './random';
import type { Realm } from './realm';

/** Roof colors, for landmarks that have them. */
export const COLORS = ['blue', 'green', 'red', 'yellow'] as const;

/** A kind of building or natural feature. */
export interface Structure {
	id: string;
	name: string;
	hasColors: boolean;
}

/**
 * Every structure, in the order they are offered. Saved maps refer to these
 * IDs, so never rename or remove one, and never change a released picture.
 */
export const STRUCTURES: readonly Structure[] = [
	{ id: 'cottage', name: 'Cottage', hasColors: true },
	{ id: 'windmill', name: 'Windmill', hasColors: true },
	{ id: 'oak', name: 'Lone tree', hasColors: false },
	{ id: 'market', name: 'Market', hasColors: true },
	{ id: 'peak', name: 'Bare peak', hasColors: false },
	{ id: 'well', name: 'Well', hasColors: true },
	{ id: 'field', name: 'Grain field', hasColors: false },
	{ id: 'castle', name: 'Castle', hasColors: true },
	{ id: 'pines', name: 'Pine forest', hasColors: false },
	{ id: 'inn', name: 'Inn', hasColors: true },
	{ id: 'boulders', name: 'Boulders', hasColors: false },
	{ id: 'watermill', name: 'Watermill', hasColors: true },
	{ id: 'scaffolding', name: 'Building site', hasColors: false },
	{ id: 'chapel', name: 'Chapel', hasColors: true },
	{ id: 'hills', name: 'Rocky hills', hasColors: false },
	{ id: 'forge', name: 'Forge', hasColors: true },
	{ id: 'pavilion', name: 'Pavilion', hasColors: false },
	{ id: 'lookout', name: 'Lookout tower', hasColors: true },
	{ id: 'grove', name: 'Grove', hasColors: false },
	{ id: 'mine', name: 'Mine', hasColors: true },
	{ id: 'mountain', name: 'Green mountain', hasColors: false },
	{ id: 'lumberyard', name: 'Lumberyard', hasColors: true },
	{ id: 'logs', name: 'Log pile', hasColors: false },
	{ id: 'woods', name: 'Wooded hills', hasColors: false },
];

/**
 * Splits a saved landmark into its structure and color.
 *
 * Args:
 *   landmark: A saved value, such as `cottage/red` or `oak`.
 *
 * Returns:
 *   The structure's ID, and the color if it has one.
 */
export function splitLandmark(landmark: string): {
	structureId: string;
	color: string | undefined;
} {
	const [structureId = '', color] = landmark.split('/');
	return { structureId, color };
}

/**
 * Joins a structure and a color into the form that is saved.
 *
 * Args:
 *   structure: The structure.
 *   color: The color to use if the structure has colors.
 *
 * Returns:
 *   The value to save.
 */
export function joinLandmark(structure: Structure, color: string): string {
	return structure.hasColors ? `${structure.id}/${color}` : structure.id;
}

/**
 * Finds a landmark's structure.
 *
 * Args:
 *   landmark: A saved value.
 *
 * Returns:
 *   The structure, or undefined if this version doesn't know it.
 */
export function structureOf(landmark: string): Structure | undefined {
	const { structureId } = splitLandmark(landmark);
	return STRUCTURES.find(({ id }) => id === structureId);
}

/**
 * Describes a landmark in words.
 *
 * Args:
 *   landmark: A saved value.
 *
 * Returns:
 *   A name such as "Cottage, red".
 */
export function describeLandmark(landmark: string): string {
	const { color } = splitLandmark(landmark);
	const name = structureOf(landmark)?.name ?? 'Unknown landmark';
	return color ? `${name}, ${color}` : name;
}

/**
 * Moves to another structure in the list, keeping the color if possible.
 *
 * Args:
 *   landmark: The current landmark.
 *   step: 1 for the next structure, or -1 for the previous one.
 *
 * Returns:
 *   The new landmark.
 */
export function changeStructure(landmark: string, step: number): string {
	const { structureId, color } = splitLandmark(landmark);
	const index = STRUCTURES.findIndex(({ id }) => id === structureId);
	const count = STRUCTURES.length;
	const next = STRUCTURES[(index + step + count) % count] as Structure;
	return joinLandmark(next, color ?? COLORS[2]);
}

/**
 * Moves to the next color.
 *
 * Args:
 *   landmark: The current landmark.
 *
 * Returns:
 *   The new landmark, or the same one if it has no colors.
 */
export function changeColor(landmark: string): string {
	const structure = structureOf(landmark);
	const { color } = splitLandmark(landmark);
	const index = COLORS.findIndex((known) => known === color);
	const next = COLORS[(index + 1) % COLORS.length] as string;
	return structure ? joinLandmark(structure, next) : landmark;
}

/**
 * Suggests a landmark, using each structure once before repeating any.
 *
 * Args:
 *   realm: The current realm.
 *   random: The source of randomness.
 *
 * Returns:
 *   A landmark to offer.
 */
export function suggestLandmark(
	realm: Realm,
	random: RandomSource = Math.random,
): string {
	const uses = new Map(STRUCTURES.map(({ id }) => [id, 0]));
	for (const { landmark } of realm.notes.values()) {
		const { structureId } = splitLandmark(landmark);
		uses.set(structureId, (uses.get(structureId) ?? 0) + 1);
	}
	const fewest = Math.min(...STRUCTURES.map(({ id }) => uses.get(id) ?? 0));
	const unused = STRUCTURES.filter(({ id }) => uses.get(id) === fewest);
	const structure = pickOne(unused, random) as Structure;
	return joinLandmark(structure, pickOne(COLORS, random) as string);
}
