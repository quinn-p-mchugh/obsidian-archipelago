/** Walks: practicing recall by going from landmark to landmark. */

import { type Cell, distanceBetween } from './hex';
import { pickOne, type RandomSource } from './random';
import { cellOf, type NoteLine, type Realm } from './realm';

/** What you try to recall. */
export type WalkMode = 'here' | 'where';

/** How well you recalled something. */
export type Rating = 'forgot' | 'some' | 'got';

/** How close a guess was in "Where it is". */
export type Guess = 'right' | 'close' | 'wrong';

/** Ratings in the order of their number keys, with their labels. */
export const RATINGS: readonly { id: Rating; label: string }[] = [
	{ id: 'forgot', label: 'Forgot' },
	{ id: 'some', label: 'Some of it' },
	{ id: 'got', label: 'Got it' },
];

/** One saved result. */
export interface Answer {
	id: string;
	mode: WalkMode;
	rating: Rating;
	at: number;
}

/**
 * Orders notes so that each step goes to the nearest one left. The start is
 * random, because always walking one way makes the reverse harder to recall.
 *
 * Args:
 *   realm: The current realm.
 *   notes: The notes to visit.
 *   random: The source of randomness.
 *
 * Returns:
 *   The IDs of the notes, in order.
 */
export function planRoute(
	realm: Realm,
	notes: readonly NoteLine[],
	random: RandomSource = Math.random,
): string[] {
	const left = new Map<string, Cell>(
		notes.map((note) => [note.id, cellOf(realm, note)]),
	);
	const route: string[] = [];
	let id = pickOne([...left.keys()], random);
	while (id !== undefined) {
		const here = left.get(id) as Cell;
		route.push(id);
		left.delete(id);
		id = nearestTo(here, left);
	}
	return random() < 0.5 ? route : route.reverse();
}

/**
 * Finds the closest remaining note.
 *
 * Args:
 *   here: Where you are.
 *   left: The remaining notes and their cells.
 *
 * Returns:
 *   The ID of the closest note, or undefined if none are left.
 */
function nearestTo(here: Cell, left: Map<string, Cell>): string | undefined {
	let best: string | undefined;
	let bestDistance = Infinity;
	for (const [id, cell] of left) {
		const distance = distanceBetween(here, cell);
		if (distance < bestDistance) {
			best = id;
			bestDistance = distance;
		}
	}
	return best;
}

/**
 * Checks a guess in "Where it is".
 *
 * Args:
 *   realm: The current realm.
 *   answerId: The note that was asked for.
 *   guessId: The note that was tapped.
 *
 * Returns:
 *   Whether the guess was right, next door, or wrong.
 */
export function judgeGuess(
	realm: Realm,
	answerId: string,
	guessId: string,
): Guess {
	if (answerId === guessId) return 'right';
	const answer = realm.notes.get(answerId);
	const guess = realm.notes.get(guessId);
	if (!answer || !guess) return 'wrong';
	const distance = distanceBetween(
		cellOf(realm, answer),
		cellOf(realm, guess),
	);
	return distance === 1 ? 'close' : 'wrong';
}

/** The ratings that guesses are saved as. */
export const GUESS_RATINGS: Readonly<Record<Guess, Rating>> = {
	right: 'got',
	close: 'some',
	wrong: 'forgot',
};

/** A walk in progress. */
export class Walk {
	private index = 0;
	private readonly ratings = new Map<string, Rating>();

	constructor(
		readonly mode: WalkMode,
		readonly route: readonly string[],
	) {}

	/** The note being asked about, or undefined when the walk is over. */
	get currentId(): string | undefined {
		return this.route[this.index];
	}

	/** The position to show, such as "3 of 10". */
	get progress(): string {
		return `${this.index + 1} of ${this.route.length}`;
	}

	/**
	 * Records how the current note went, and moves on.
	 *
	 * Args:
	 *   rating: The rating, or null if it was skipped.
	 */
	answer(rating: Rating | null): void {
		const id = this.currentId;
		if (id !== undefined && rating) this.ratings.set(id, rating);
		this.index++;
	}

	/** The IDs of notes that weren't fully recalled, including unrated ones. */
	get needPractice(): string[] {
		return this.route
			.slice(0, this.index)
			.filter((id) => this.ratings.get(id) !== 'got');
	}

	/**
	 * Sums up the walk.
	 *
	 * Returns:
	 *   A sentence such as "10 notes: 6 got it, 3 some of it, 1 forgot."
	 */
	summarize(): string {
		const seen = Math.min(this.index, this.route.length);
		const given = [...this.ratings.values()];
		const parts = [...RATINGS].reverse().flatMap(({ id, label }) => {
			const count = given.filter((rating) => rating === id).length;
			return count ? [`${count} ${label.toLowerCase()}`] : [];
		});
		const unrated = seen - given.length;
		if (unrated) parts.push(`${unrated} not rated`);
		const notes = `${seen} ${seen === 1 ? 'note' : 'notes'}`;
		return parts.length ? `${notes}: ${parts.join(', ')}.` : `${notes}.`;
	}
}
