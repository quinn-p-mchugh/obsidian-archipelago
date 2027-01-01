import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	areTouching,
	cellsWithin,
	cornersOf,
	distanceBetween,
	neighborsOf,
	roundToCell,
} from '../../src/core/grid';
import { cellToMap, mapToCell } from '../../src/map/projection';

test('a cell has four sides and four corners, and touches all eight', () => {
	const cell = { q: 3, r: -2 };
	const sides = neighborsOf(cell);
	const corners = cornersOf(cell);
	const around = [...sides, ...corners];
	assert.equal(new Set(around.map(({ q, r }) => `${q},${r}`)).size, 8);
	assert.ok(sides.every((other) => distanceBetween(cell, other) === 1));
	assert.ok(corners.every((other) => distanceBetween(cell, other) === 2));
	assert.ok(around.every((other) => areTouching(cell, other)));
	assert.equal(areTouching(cell, cell), false);
});

test('nearby cells are listed nearest first', () => {
	const cells = cellsWithin({ q: 0, r: 0 }, 2);
	const distances = cells.map((cell) => distanceBetween({ q: 0, r: 0 }, cell));
	assert.equal(cells.length, 13);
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
