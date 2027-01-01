import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	ANCHOR,
	DEFAULT_SETTINGS,
	fitPicture,
	measure,
	type Shape,
} from '../../src/art/fit';

/** Draws a made-up picture from a rule that says which pixels are solid. */
function draw(
	size: number,
	isSolid: (x: number, y: number) => boolean,
): Shape {
	const solid = new Uint8Array(size * size);
	solid.forEach((_, index) => {
		const isOn = isSolid(index % size, Math.floor(index / size));
		solid[index] = isOn ? 1 : 0;
	});
	const shape = measure(solid, size);
	assert.ok(shape);
	return shape;
}

/** A square block seen at the map's angle: 80 wide, with its foot at y=90. */
const block = draw(
	100,
	(x, y) => Math.abs(x - 50) < 40 && y > 30 && y < 90 - Math.abs(x - 50) / 2,
);

/** A tree with a thin trunk, whose foot is at y=90. */
const tree = draw(100, (x, y) =>
	y < 70 ? Math.hypot(x - 50, y - 40) < 30 : Math.abs(x - 50) < 3 && y < 90,
);

test('the base of a house and the trunk of a tree are both found', () => {
	assert.ok(Math.abs(block.base - 20) <= 1, `${block.base}`);
	assert.ok(tree.base <= 4, `${tree.base}`);
});

test('a picture stands in the middle of its tile at any size', () => {
	const picture = { width: 100, height: 100 };
	for (const shape of [block, tree]) {
		for (const size of [0.5, 1, 1.5]) {
			const settings = { ...DEFAULT_SETTINGS, size };
			const area = fitPicture(picture, shape, settings);
			const scale = area.width / 100;
			const foot = shape.top + shape.height - shape.base;
			assert.ok(Math.abs(area.top + foot * scale - ANCHOR.y) < 0.001);
			const middle = shape.left + shape.width / 2;
			assert.ok(Math.abs(area.left + middle * scale - ANCHOR.x) < 0.001);
		}
	}
});

test('a picture with its own ground covers the tile', () => {
	const settings = { ...DEFAULT_SETTINGS, hasGround: true };
	const area = fitPicture({ width: 100, height: 100 }, block, settings);
	assert.ok(Math.abs((area.width / 100) * block.width - 240) < 0.001);
});

test('an empty picture has no shape', () => {
	assert.equal(measure(new Uint8Array(16), 4), null);
});
