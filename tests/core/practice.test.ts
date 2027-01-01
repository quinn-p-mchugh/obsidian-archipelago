import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
	addTime,
	type Comparison,
	createComparison,
	currentStep,
	explainResult,
	finishStep,
	matchWritten,
	opensAt,
	renameInComparison,
	scoreRecalled,
	scoreRemembered,
	STEPS,
} from '../../src/core/comparison';
import { INCLUDED } from 'archipelago:packs';
import {
	describeLandmark,
	packOf,
	STARTERS,
	suggestLandmark,
} from '../../src/core/landmarks';
import { emptyRealm } from '../../src/core/realm';
import { updateNote } from '../../src/core/edits';
import { judgeGuess, planRoute, Walk } from '../../src/core/walk';
import { apply, noteAt, place, realmWith, seededRandom } from './helpers';

const PATHS = Array.from({ length: 60 }, (_, index) => `Note ${index}.md`);

/** Starts a comparison, and fails the test if it can't. */
function begin(): Comparison {
	const comparison = createComparison(PATHS, seededRandom(1));
	assert.ok(comparison);
	return comparison;
}

test('a walk visits every note once, stepping to nearby ones', () => {
	const realm = realmWith([0, 0], [1, 0], [2, 0], [3, 0], [4, 0]);
	for (let seed = 0; seed < 20; seed++) {
		const notes = [...realm.notes.values()];
		const route = planRoute(realm, notes, seededRandom(seed));
		assert.equal(new Set(route).size, 5);
	}
});

test('walks start in different places', () => {
	const realm = realmWith([0, 0], [1, 0], [2, 0], [3, 0], [4, 0]);
	const random = seededRandom(3);
	const starts = Array.from(
		{ length: 40 },
		() => planRoute(realm, [...realm.notes.values()], random)[0],
	);
	assert.ok(new Set(starts).size > 2);
});

test('guesses are right, next door, or wrong', () => {
	const realm = realmWith([0, 0], [1, 0], [2, 0]);
	const [a, b, c] = ['0.md', '1.md', '2.md'].map(
		(path) => noteAt(realm, path).id,
	) as [string, string, string];
	assert.equal(judgeGuess(realm, a, a), 'right');
	assert.equal(judgeGuess(realm, a, b), 'close');
	assert.equal(judgeGuess(realm, a, c), 'wrong');
});

test('a walk sums up its ratings and offers the rest again', () => {
	const walk = new Walk('here', ['a', 'b', 'c']);
	walk.answer('got');
	walk.answer('forgot');
	walk.answer(null);
	assert.equal(walk.currentId, undefined);
	assert.equal(walk.summarize(), '3 notes: 1 got it, 1 forgot, 1 not rated.');
	assert.deepEqual(walk.needPractice, ['b', 'c']);
});

test('every included pack is credited, has ground, and keeps its license', () => {
	const credits = readFileSync('CREDITS.md', 'utf8');
	for (const pack of INCLUDED) {
		assert.ok(pack.tile, pack.name);
		for (const credit of pack.credits) {
			assert.ok(credits.includes(`[${credit.title}](${credit.link})`));
			assert.ok(credits.includes(`[${credit.creator}]`));
		}
		const files = readdirSync(`art/${pack.id}`);
		assert.ok(files.some((name) => name.startsWith('License')), pack.name);
	}
});

test('landmarks for notes added in Canvas exist', () => {
	const ids = INCLUDED.flatMap(({ pictures }) => pictures.map(({ id }) => id));
	for (const id of STARTERS) assert.ok(ids.includes(id), id);
});

test('landmarks are named after their files', () => {
	assert.equal(describeLandmark('my:Dead Town/houses/old_shed.png'), 'Old shed');
	assert.equal(describeLandmark('halloween/Jack-o-lantern'), 'Jack-o-lantern');
});

test('suggestions stay in the last pack and use each picture once', () => {
	const space = packOf(INCLUDED, 'space/Dome');
	assert.ok(space);
	assert.match(suggestLandmark(emptyRealm(), INCLUDED), /^medieval\//);
	const random = seededRandom(5);
	const used = new Set(['space/Dome']);
	let realm = realmWith();
	for (let index = 0; index < space.pictures.length; index++) {
		const landmark = index
			? suggestLandmark(realm, INCLUDED, random)
			: 'space/Dome';
		used.add(landmark);
		realm = place(realm, `${index}.md`, index * 3, 0);
		const { id } = noteAt(realm, `${index}.md`);
		realm = apply(realm, updateNote(realm, id, { landmark }));
	}
	assert.deepEqual([...used].sort(), space.pictures.map(({ id }) => id).sort());
});

test('a comparison splits 48 different notes in half', () => {
	const { mapNotes, listNotes, testOrder } = begin();
	assert.equal(mapNotes.length, 24);
	assert.equal(listNotes.length, 24);
	assert.equal(new Set([...mapNotes, ...listNotes]).size, 48);
	assert.deepEqual(
		[...testOrder].sort(),
		[...mapNotes, ...listNotes].sort(),
	);
	assert.equal(createComparison(PATHS.slice(0, 47)), null);
});

test('steps come in order, with waits of two days and a week', () => {
	const day = 24 * 60 * 60 * 1000;
	let comparison = begin();
	for (const step of STEPS) {
		assert.equal(currentStep(comparison), step);
		comparison = finishStep(comparison, step, 1000);
	}
	assert.equal(currentStep(comparison), null);
	assert.equal(opensAt(comparison, 'list-2'), 1000 + 2 * day);
	assert.equal(opensAt(comparison, 'write'), 1000 + 7 * day);
	assert.equal(opensAt(comparison, 'walk-1'), 0);
});

test('a long pause counts as two minutes of practice', () => {
	const comparison = addTime(addTime(begin(), 'read', 30), 'read', 9999);
	assert.equal(comparison.seconds.read, 150);
});

test('each side is scored on its own', () => {
	const start = begin();
	const [first = '', second = ''] = start.mapNotes;
	const [third = ''] = start.listNotes;
	const comparison: Comparison = {
		...start,
		remembered: [first, second, third],
		recalled: { [first]: 'got', [third]: 'some' },
	};
	assert.deepEqual(scoreRemembered(comparison), { map: 2, list: 1 });
	assert.deepEqual(scoreRecalled(comparison), { map: 1, list: 0 });
});

test('a lead of seven is clear, and six is not', () => {
	assert.match(explainResult({ map: 17, list: 10 }), /map is clearly ahead/);
	assert.match(explainResult({ map: 16, list: 10 }), /Too close to tell/);
	assert.match(explainResult({ map: 3, list: 10 }), /list is clearly ahead/);
});

test('written titles match without regard to case or punctuation', () => {
	const titles = new Map([
		['a.md', "Bees' Dance"],
		['b.md', 'Soil'],
	]);
	assert.deepEqual(matchWritten('bees dance\n\nsoils', titles), ['a.md']);
});

test('a comparison follows renamed notes', () => {
	const start = begin();
	const [first = ''] = start.mapNotes;
	const renamed = renameInComparison(start, first, 'New.md');
	assert.equal(renamed.mapNotes[0], 'New.md');
	assert.ok(renamed.testOrder.includes('New.md'));
	assert.ok(!renamed.testOrder.includes(first));
});
