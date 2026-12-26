/**
 * The map-or-list comparison: does the map help you remember?
 *
 * 48 notes are split at random. Half go on the map and half stay in a list.
 * Both halves get the same amount of practice, then a test a week later.
 */

import { type RandomSource, shuffle } from './random';
import { renamedPath } from './edits';
import type { Rating } from './walk';

/** How many notes go on each side. */
export const SIDE_SIZE = 24;

/** How far ahead one side must be before the result means something. */
export const CLEAR_LEAD = 7;

const DAY = 24 * 60 * 60 * 1000;

/** Longest pause that still counts as practice time, in seconds. */
const MAX_PAUSE = 120;

/** The steps, in order. The two sides swap order the second time. */
export const STEPS = [
	'place',
	'read',
	'walk-1',
	'list-1',
	'list-2',
	'walk-2',
	'write',
	'check',
	'recall',
] as const;

/** One step of the comparison. */
export type Step = (typeof STEPS)[number];

/** Everything saved about a comparison. */
export interface Comparison {
	mapNotes: string[];
	listNotes: string[];
	/** When each finished step ended, in milliseconds. */
	finished: Partial<Record<Step, number>>;
	/** Active seconds spent on each step. */
	seconds: Partial<Record<Step, number>>;
	/** Notes already done in the current step, so it can be resumed. */
	progress: string[];
	/** What you wrote from memory. */
	written: string;
	/** The notes you confirmed you had written down. */
	remembered: string[];
	/** How well you recalled each note's content from its title. */
	recalled: Record<string, Rating>;
	/** The order in which titles are shown in the final test. */
	testOrder: string[];
}

/** The two totals that are compared. */
export interface Score {
	map: number;
	list: number;
}

/**
 * Starts a comparison.
 *
 * Args:
 *   paths: Notes to choose from. None should be on the map yet.
 *   random: The source of randomness.
 *
 * Returns:
 *   The comparison, or null if there are too few notes.
 */
export function createComparison(
	paths: readonly string[],
	random: RandomSource = Math.random,
): Comparison | null {
	if (paths.length < SIDE_SIZE * 2) return null;
	const chosen = shuffle(paths, random).slice(0, SIDE_SIZE * 2);
	return {
		mapNotes: chosen.slice(0, SIDE_SIZE),
		listNotes: chosen.slice(SIDE_SIZE),
		finished: {},
		seconds: {},
		progress: [],
		written: '',
		remembered: [],
		recalled: {},
		testOrder: shuffle(chosen, random),
	};
}

/**
 * Finds the step to do next.
 *
 * Args:
 *   comparison: The comparison.
 *
 * Returns:
 *   The first unfinished step, or null when everything is done.
 */
export function currentStep(comparison: Comparison): Step | null {
	return STEPS.find((step) => !comparison.finished[step]) ?? null;
}

/**
 * Finds when a step can begin. The second practice waits two days after the
 * first, and the test waits a week.
 *
 * Args:
 *   comparison: The comparison.
 *   step: The step to check.
 *
 * Returns:
 *   A time in milliseconds, or 0 if it can begin right away.
 */
export function opensAt(comparison: Comparison, step: Step): number {
	const firstSession = comparison.finished['list-1'] ?? 0;
	if (step === 'list-2') return firstSession + 2 * DAY;
	if (step === 'write') return firstSession + 7 * DAY;
	return 0;
}

/**
 * Marks a step as finished.
 *
 * Args:
 *   comparison: The comparison. It is not changed.
 *   step: The step that ended.
 *   now: The current time, in milliseconds.
 *
 * Returns:
 *   The updated comparison.
 */
export function finishStep(
	comparison: Comparison,
	step: Step,
	now: number,
): Comparison {
	return {
		...comparison,
		finished: { ...comparison.finished, [step]: now },
		progress: [],
	};
}

/**
 * Adds practice time to a step. Long pauses count as two minutes, so that
 * walking away doesn't look like studying.
 *
 * Args:
 *   comparison: The comparison. It is not changed.
 *   step: The step being done.
 *   seconds: Time since the last action.
 *
 * Returns:
 *   The updated comparison.
 */
export function addTime(
	comparison: Comparison,
	step: Step,
	seconds: number,
): Comparison {
	const total =
		(comparison.seconds[step] ?? 0) + Math.min(seconds, MAX_PAUSE);
	return { ...comparison, seconds: { ...comparison.seconds, [step]: total } };
}

/**
 * Marks one note as done in the current step.
 *
 * Args:
 *   comparison: The comparison. It is not changed.
 *   path: The note.
 *
 * Returns:
 *   The updated comparison.
 */
export function addProgress(comparison: Comparison, path: string): Comparison {
	const progress = [...new Set([...comparison.progress, path])];
	return { ...comparison, progress };
}

/**
 * Lists the notes that are left in the current step.
 *
 * Args:
 *   comparison: The comparison.
 *   paths: All of the notes in the step.
 *
 * Returns:
 *   The ones not done yet, in the same order.
 */
export function remaining(
	comparison: Comparison,
	paths: readonly string[],
): string[] {
	const done = new Set(comparison.progress);
	return paths.filter((path) => !done.has(path));
}

/**
 * Adds up the practice time on each side.
 *
 * Args:
 *   comparison: The comparison.
 *
 * Returns:
 *   Seconds spent on the map notes and on the list notes.
 */
export function timeSpent(comparison: Comparison): Score {
	const total = (steps: Step[]): number =>
		steps.reduce((sum, step) => sum + (comparison.seconds[step] ?? 0), 0);
	return {
		map: total(['place', 'walk-1', 'walk-2']),
		list: total(['read', 'list-1', 'list-2']),
	};
}

/**
 * Counts how many notes on each side meet a condition.
 *
 * Args:
 *   comparison: The comparison.
 *   isCounted: The condition.
 *
 * Returns:
 *   The two counts.
 */
function countSides(
	comparison: Comparison,
	isCounted: (path: string) => boolean,
): Score {
	return {
		map: comparison.mapNotes.filter(isCounted).length,
		list: comparison.listNotes.filter(isCounted).length,
	};
}

/**
 * Scores the main measure: notes you wrote down without any help.
 *
 * Args:
 *   comparison: The comparison.
 *
 * Returns:
 *   How many were remembered on each side.
 */
export function scoreRemembered(comparison: Comparison): Score {
	const remembered = new Set(comparison.remembered);
	return countSides(comparison, (path) => remembered.has(path));
}

/**
 * Scores the second measure: content fully recalled from the title.
 *
 * Args:
 *   comparison: The comparison.
 *
 * Returns:
 *   How many were rated "Got it" on each side.
 */
export function scoreRecalled(comparison: Comparison): Score {
	return countSides(
		comparison,
		(path) => comparison.recalled[path] === 'got',
	);
}

/**
 * Says what the result means, by the rule set before the test.
 *
 * Args:
 *   score: How many notes were remembered on each side.
 *
 * Returns:
 *   One or two sentences.
 */
export function explainResult({ map, list }: Score): string {
	if (map - list >= CLEAR_LEAD) {
		return 'The map is clearly ahead. By the rule you set in advance, build the full version.';
	}
	if (list - map >= CLEAR_LEAD) {
		return 'The list is clearly ahead. By the rule you set in advance, stop or rethink the idea.';
	}
	return "Too close to tell. A gap this size can happen by chance. Continue only if you enjoyed the map and used it without being reminded.";
}

/**
 * Lowercases text and drops everything but letters and digits.
 *
 * Args:
 *   text: The text to simplify.
 *
 * Returns:
 *   Text that is easy to compare.
 */
function simplify(text: string): string {
	return text
		.toLowerCase()
		.replace(/[^\p{L}\p{N}]+/gu, ' ')
		.trim();
}

/**
 * Finds titles that match what was written, as a starting point for checking.
 *
 * Args:
 *   written: One remembered note per line.
 *   titles: Titles by path.
 *
 * Returns:
 *   The paths of matching notes.
 */
export function matchWritten(
	written: string,
	titles: ReadonlyMap<string, string>,
): string[] {
	const lines = new Set(written.split('\n').map(simplify));
	lines.delete('');
	return [...titles].flatMap(([path, title]) =>
		lines.has(simplify(title)) ? [path] : [],
	);
}

/**
 * Follows a renamed file or folder.
 *
 * Args:
 *   comparison: The comparison. It is not changed.
 *   oldPath: The path before.
 *   newPath: The path now.
 *
 * Returns:
 *   The updated comparison.
 */
export function renameInComparison(
	comparison: Comparison,
	oldPath: string,
	newPath: string,
): Comparison {
	const update = (path: string): string =>
		renamedPath(path, oldPath, newPath);
	return {
		...comparison,
		mapNotes: comparison.mapNotes.map(update),
		listNotes: comparison.listNotes.map(update),
		progress: comparison.progress.map(update),
		remembered: comparison.remembered.map(update),
		testOrder: comparison.testOrder.map(update),
		recalled: Object.fromEntries(
			Object.entries(comparison.recalled).map(([path, rating]) => [
				update(path),
				rating,
			]),
		),
	};
}
