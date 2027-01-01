/** Works out how big to draw a picture, and where, so it stands on a tile. */

/** The size of a finished picture, and where the middle of the tile falls. */
export const IMAGE_SIZE = 256;
export const ANCHOR = { x: 128, y: 176 };

/** How solid a pixel must be to count. Skips shadows and smooth edges. */
const SOLID = 128;
/** The widest a landmark can be. A tile is 240 wide. */
const MAX_WIDTH = 206;
/** The most room a landmark can use above and below the tile's middle. */
const MAX_ABOVE = 170;
/** A picture with its own ground covers the whole tile, down to its base. */
const GROUND = { width: 240, below: 77 };

/** Adjustments for a whole pack, which the person makes in settings. */
export interface PackSettings {
	/** 1 is the normal size. */
	size: number;
	/** How far to raise it, in map pixels. */
	lift: number;
	/** True if each picture already has ground painted under it. */
	hasGround: boolean;
}

export const DEFAULT_SETTINGS: PackSettings = {
	size: 1,
	lift: 0,
	hasGround: false,
};

/** An area in pixels. */
export interface Area {
	left: number;
	top: number;
	width: number;
	height: number;
}

/** The solid part of a picture. */
export interface Shape extends Area {
	/** How far above its lowest point the middle of its base is. */
	base: number;
}

/**
 * Marks the solid pixels.
 *
 * Args:
 *   data: Four bytes for each pixel, as a canvas gives them.
 *
 * Returns:
 *   One byte for each pixel, set to 1 where it is solid.
 */
export function findSolid(data: Uint8ClampedArray): Uint8Array {
	const solid = new Uint8Array(data.length / 4);
	for (let index = 0; index < solid.length; index++) {
		solid[index] = (data[index * 4 + 3] ?? 0) >= SOLID ? 1 : 0;
	}
	return solid;
}

/**
 * Measures the solid part of a picture.
 *
 * At this angle, a square base starts as a point at the front and widens by 4
 * pixels for each pixel up. So the base ends where the shape stops widening,
 * which finds a tree's trunk as well as a house's walls.
 *
 * Args:
 *   solid: One byte for each pixel, set to 1 where it is solid.
 *   columns: The picture's width.
 *
 * Returns:
 *   The shape, or null if nothing is solid.
 */
export function measure(solid: Uint8Array, columns: number): Shape | null {
	const rows = new Map<number, { first: number; last: number }>();
	solid.forEach((value, index) => {
		if (!value) return;
		const x = index % columns;
		const y = Math.floor(index / columns);
		const row = rows.get(y);
		rows.set(y, {
			first: Math.min(row?.first ?? x, x),
			last: Math.max(row?.last ?? x, x),
		});
	});
	if (!rows.size) return null;
	const left = Math.min(...[...rows.values()].map(({ first }) => first));
	const right = Math.max(...[...rows.values()].map(({ last }) => last)) + 1;
	const top = Math.min(...rows.keys());
	const bottom = Math.max(...rows.keys()) + 1;
	const width = right - left;
	let base = 0;
	while (base < width / 4) {
		const row = rows.get(bottom - 1 - base);
		// Half the full slope allows for rounded corners.
		if (!row || row.last - row.first + 1 < base * 2) break;
		base++;
	}
	return { left, top, width, height: bottom - top, base };
}

/**
 * Works out where to draw a picture so that its shape stands on the tile.
 *
 * Args:
 *   picture: The picture's full size.
 *   shape: Its solid part, in the same pixels.
 *   settings: The pack's adjustments.
 *
 * Returns:
 *   Where the whole picture goes in the finished one.
 */
export function fitPicture(
	picture: { width: number; height: number },
	shape: Shape,
	settings: PackSettings,
): Area {
	const { hasGround } = settings;
	const bottom = ANCHOR.y + (hasGround ? GROUND.below : 0);
	const fitted = hasGround
		? Math.min(GROUND.width / shape.width, bottom / shape.height)
		: Math.min(
				MAX_WIDTH / shape.width,
				MAX_ABOVE / (shape.height - shape.base),
			);
	const scale = fitted * settings.size;
	const foot = shape.top + shape.height - (hasGround ? 0 : shape.base);
	return {
		left: ANCHOR.x - (shape.left + shape.width / 2) * scale,
		top: bottom - settings.lift - foot * scale,
		width: picture.width * scale,
		height: picture.height * scale,
	};
}
