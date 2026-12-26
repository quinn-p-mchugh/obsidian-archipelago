/** Loads the pictures and answers questions about their pixels. */

import { PICTURES } from './pictures';

/**
 * The size of every picture, and where the middle of the tile falls in it.
 * These match tools/art/render.html, so change both together.
 */
export const IMAGE_SIZE = 256;
export const ANCHOR = { x: 128, y: 176 };

/** Shown when a note is missing, or its landmark isn't in this version. */
export const RUIN = 'ruin';

/** How solid a pixel must be to count as part of a landmark. Skips shadows. */
const SOLID = 128;

/** Every picture, ready to draw. */
export class ImageSet {
	private constructor(
		private readonly images: ReadonlyMap<string, HTMLImageElement>,
		private readonly solid: ReadonlyMap<string, Uint8Array>,
	) {}

	/**
	 * Loads every picture.
	 *
	 * Returns:
	 *   The loaded set.
	 */
	static async load(): Promise<ImageSet> {
		const images = new Map<string, HTMLImageElement>();
		await Promise.all(
			Object.entries(PICTURES).map(async ([name, source]) => {
				const image = new Image();
				image.src = source;
				await image.decode();
				images.set(name, image);
			}),
		);
		return new ImageSet(images, readSolidPixels(images));
	}

	/**
	 * Finds a picture.
	 *
	 * Args:
	 *   name: The picture's name, or a saved landmark.
	 *
	 * Returns:
	 *   The picture, or a ruin if this version doesn't have it.
	 */
	get(name: string): HTMLImageElement {
		return (this.images.get(name) ??
			this.images.get(RUIN)) as HTMLImageElement;
	}

	/**
	 * Checks whether a point in a picture is part of the landmark.
	 *
	 * Args:
	 *   name: The picture's name.
	 *   x: Pixels from the left of the picture.
	 *   y: Pixels from the top.
	 *
	 * Returns:
	 *   True if something solid is drawn there.
	 */
	isSolid(name: string, x: number, y: number): boolean {
		const isInside = x >= 0 && y >= 0 && x < IMAGE_SIZE && y < IMAGE_SIZE;
		const pixels = this.solid.get(name) ?? this.solid.get(RUIN);
		const index = Math.floor(y) * IMAGE_SIZE + Math.floor(x);
		return isInside && pixels?.[index] === 1;
	}
}

/**
 * Records which pixels of each picture are solid.
 *
 * Args:
 *   images: The loaded pictures.
 *
 * Returns:
 *   One byte per pixel for each picture, set to 1 where it is solid.
 */
function readSolidPixels(
	images: ReadonlyMap<string, HTMLImageElement>,
): Map<string, Uint8Array> {
	const canvas = createEl('canvas');
	canvas.width = IMAGE_SIZE;
	canvas.height = IMAGE_SIZE;
	const context = canvas.getContext('2d', { willReadFrequently: true });
	const result = new Map<string, Uint8Array>();
	if (!context) return result;
	for (const [name, image] of images) {
		context.clearRect(0, 0, IMAGE_SIZE, IMAGE_SIZE);
		context.drawImage(image, 0, 0);
		const { data } = context.getImageData(0, 0, IMAGE_SIZE, IMAGE_SIZE);
		const solid = new Uint8Array(IMAGE_SIZE * IMAGE_SIZE);
		for (let index = 0; index < solid.length; index++) {
			solid[index] = (data[index * 4 + 3] ?? 0) >= SOLID ? 1 : 0;
		}
		result.set(name, solid);
	}
	return result;
}
