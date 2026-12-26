import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	cellsWithin,
	distanceBetween,
	neighborsOf,
	roundToCell,
} from '../../src/core/hex';
import { cellToMap, mapToCell } from '../../src/map/projection';

test('a cell has six neighbors, all one step away', () => {
	const cell = { q: 3, r: -2 };
	const neighbors = neighborsOf(cell);
	assert.equal(new Set(neighbors.map(({ q, r }) => `${q},${r}`)).size, 6);
	assert.ok(neighbors.every((other) => distanceBetween(cell, other) === 1));
});

test('nearby cells are listed nearest first', () => {
	const cells = cellsWithin({ q: 0, r: 0 }, 2);
	const distances = cells.map((cell) => distanceBetween({ q: 0, r: 0 }, cell));
	assert.equal(cells.length, 19);
	assert.deepEqual(
		distances,
		[...distances].sort((a, b) => a - b),
	);
});

test('every cell converts to the map and back', () => {
	for (const cell of cellsWithin({ q: 5, r: -7 }, 6)) {
		const { x, y } = cellToMap(cell);
		assert.deepEqual(mapToCell({ x, y }), cell);
		assert.deepEqual(mapToCell({ x: x + 60, y: y - 30 }), cell);
	}
});

test('rounding never returns negative zero', () => {
	const { q, r } = roundToCell(-0.1, -0.1);
	assert.ok(Object.is(q, 0) && Object.is(r, 0));
});
