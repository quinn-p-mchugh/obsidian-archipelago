/** Words that say what a drop or tap will do before it happens. */

import type { Placement, Realm } from './realm';

/**
 * Names an island.
 *
 * Args:
 *   realm: The realm that holds it.
 *   islandId: The island's ID.
 *
 * Returns:
 *   Its name, followed by "island" unless the name already ends that way.
 */
export function islandLabel(realm: Realm, islandId: string): string {
	const name = realm.islands.get(islandId)?.name ?? 'this';
	return /\bisland( \d+)?$/i.test(name) ? name : `${name} island`;
}

/**
 * Describes what putting a note somewhere will do.
 *
 * Args:
 *   realm: The current realm.
 *   placement: The result of checking the space.
 *   fromIslandId: The island a note is leaving, if it is already placed.
 *
 * Returns:
 *   A short label.
 */
export function placementLabel(
	realm: Realm,
	placement: Placement,
	fromIslandId?: string,
): string {
	switch (placement.kind) {
		case 'taken':
			return 'This space is taken';
		case 'channel':
			return 'Too close to another island';
		case 'corner':
			return 'Notes join an island side by side, not at a corner';
		case 'new':
			return 'Start a new island here';
		case 'join':
			if (placement.islandId === fromIslandId) return 'Move here';
			return `${fromIslandId ? 'Move to' : 'Place on'} ${islandLabel(realm, placement.islandId)}`;
	}
}
