/** Landmarks, and the packs they come from. */

import { pickOne, type RandomSource } from './random';
import type { Realm } from './realm';

/** Who made a pack, and how it may be used. */
export interface Credit {
	title: string;
	creator: string;
	link?: string;
	creatorLink?: string;
	supportLink?: string;
	license?: string;
	licenseLink?: string;
	changes?: string;
}

/** One picture. Saved maps refer to its ID, so a released ID never changes. */
export interface Picture {
	/** Such as `medieval/Castle`, or `my:Dead Town/houses/shed.png`. */
	id: string;
	name: string;
	/** An address that an image element can show. */
	source: string;
}

/** A folder of pictures. */
export interface Pack {
	/** The start of every ID in it, such as `medieval` or `my:Dead Town`. */
	id: string;
	name: string;
	credits: readonly Credit[];
	pictures: readonly Picture[];
	/** The ground under its landmarks. Without one, they stand on grass. */
	tile: Picture | null;
}

/** Marks a landmark that comes from the person's own art folder. */
export const OWN = 'my:';

/** The pack that is offered first. */
const FIRST_PACK = 'medieval';

/** For notes added in Canvas, which don't have a landmark yet. */
export const STARTERS: readonly string[] = [
	'Cottage',
	'Windmill',
	'Lone tree',
	'Market',
	'Bare peak',
	'Well',
	'Castle',
	'Pine forest',
	'Inn',
	'Boulders',
	'Watermill',
	'Chapel',
].map((name) => `${FIRST_PACK}/${name}`);

/**
 * Names a picture after its file.
 *
 * Args:
 *   path: A path or an ID, such as `houses/old_shed.png`.
 *
 * Returns:
 *   A name such as "Old shed".
 */
export function describeLandmark(path: string): string {
	const file = path.split('/').at(-1) ?? '';
	const name = file
		.replace(/\.(png|webp|jpe?g)$/i, '')
		.replace(/_+/g, ' ')
		.trim();
	return name.charAt(0).toUpperCase() + name.slice(1);
}

/**
 * Finds the pack that a landmark is from.
 *
 * Args:
 *   packs: Every pack.
 *   landmark: The landmark's ID.
 *
 * Returns:
 *   The pack, or undefined if it isn't there.
 */
export function packOf(
	packs: readonly Pack[],
	landmark: string,
): Pack | undefined {
	return packs.find(({ id }) => landmark.startsWith(`${id}/`));
}

/**
 * Suggests a landmark from the pack used last, so that an island keeps its
 * style. Each picture is used once before any repeats.
 *
 * Args:
 *   realm: The current realm.
 *   packs: Every pack.
 *   random: The source of randomness.
 *
 * Returns:
 *   A landmark to offer.
 */
export function suggestLandmark(
	realm: Realm,
	packs: readonly Pack[],
	random: RandomSource = Math.random,
): string {
	const used = [...realm.notes.values()].map(({ landmark }) => landmark);
	const last = packOf(packs, used.at(-1) ?? '');
	const pack = last ?? packOf(packs, `${FIRST_PACK}/`);
	const ids = (pack?.pictures ?? []).map(({ id }) => id);
	const uses = new Map(ids.map((id) => [id, 0]));
	for (const id of used) uses.set(id, (uses.get(id) ?? 0) + 1);
	const fewest = Math.min(...ids.map((id) => uses.get(id) ?? 0));
	const unused = ids.filter((id) => uses.get(id) === fewest);
	return pickOne(unused, random) ?? (STARTERS[0] as string);
}
