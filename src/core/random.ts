/** Random choices. Every function accepts its source, so tests can fix it. */

/** Returns a number from 0 up to, but not including, 1. */
export type RandomSource = () => number;

/**
 * Picks one item at random.
 *
 * Args:
 *   items: The items to pick from.
 *   random: The source of randomness.
 *
 * Returns:
 *   One item, or undefined if there are none.
 */
export function pickOne<T>(
	items: readonly T[],
	random: RandomSource = Math.random,
): T | undefined {
	return items[Math.floor(random() * items.length)];
}

/**
 * Puts items in a random order, with every order equally likely.
 *
 * Args:
 *   items: The items. They are not changed.
 *   random: The source of randomness.
 *
 * Returns:
 *   A shuffled copy.
 */
export function shuffle<T>(
	items: readonly T[],
	random: RandomSource = Math.random,
): T[] {
	const result = [...items];
	for (let last = result.length - 1; last > 0; last--) {
		const other = Math.floor(random() * (last + 1));
		[result[last], result[other]] = [result[other] as T, result[last] as T];
	}
	return result;
}

/**
 * Makes a short ID that is very unlikely to repeat.
 *
 * Args:
 *   random: The source of randomness.
 *
 * Returns:
 *   Eight lowercase letters and digits.
 */
export function createId(random: RandomSource = Math.random): string {
	const letters = 'abcdefghijklmnopqrstuvwxyz0123456789';
	return Array.from({ length: 8 }, () => pickOne([...letters], random)).join(
		'',
	);
}
