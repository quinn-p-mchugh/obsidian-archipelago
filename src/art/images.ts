/** Prepares pictures for the map, and answers questions about their pixels. */

import {
	DEFAULT_SETTINGS,
	findSolid,
	fitPicture,
	IMAGE_SIZE,
	measure,
	type PackSettings,
	type Shape,
} from './fit';
import type { ArtLibrary } from './library';

/** Shown when a note is missing. */
export const RUIN = 'ruin';

/** Pictures are measured at this size at most, to save time. */
const MEASURE_SIZE = 256;

/** A picture that is ready to draw. */
interface Ready {
	canvas: HTMLCanvasElement;
	/** One byte for each pixel, set to 1 where it is solid. */
	solid: Uint8Array;
}

/** Pictures for the map. Each is prepared the first time it is needed. */
export class ImageSet {
	private readonly ready = new Map<string, Ready | 'loading' | 'missing'>();

	constructor(
		private readonly library: ArtLibrary,
		private readonly onReady: () => void,
	) {}

	/**
	 * Gets a landmark's picture.
	 *
	 * Args:
	 *   landmark: Its ID.
	 *
	 * Returns:
	 *   The picture, or null if it is missing or still loading.
	 */
	landmark(landmark: string): HTMLCanvasElement | null {
		const settings = this.library.settingsFor(landmark);
		return this.find(landmark, landmark, settings)?.canvas ?? null;
	}

	/**
	 * Gets the ground under a landmark.
	 *
	 * Args:
	 *   landmark: The landmark's ID.
	 *
	 * Returns:
	 *   The picture, or null if the landmark has its own ground, or if the
	 *   ground is still loading.
	 */
	ground(landmark: string): HTMLCanvasElement | null {
		const { hasGround } = this.library.settingsFor(landmark);
		const isThere = this.ready.get(landmark) !== 'missing';
		if (hasGround && isThere) return null;
		const tile = this.library.tileFor(landmark);
		const settings = { ...DEFAULT_SETTINGS, hasGround: true };
		return this.find(`ground:${tile}`, tile, settings)?.canvas ?? null;
	}

	/**
	 * Checks whether a landmark's picture can't be found or read.
	 *
	 * Args:
	 *   landmark: The landmark's ID.
	 *
	 * Returns:
	 *   True if it is missing.
	 */
	isMissing(landmark: string): boolean {
		return this.ready.get(landmark) === 'missing';
	}

	/**
	 * Checks whether a point in a picture is part of the landmark.
	 *
	 * Args:
	 *   landmark: The landmark's ID.
	 *   x: Pixels from the left of the picture.
	 *   y: Pixels from the top.
	 *
	 * Returns:
	 *   True if something solid is drawn there.
	 */
	isSolid(landmark: string, x: number, y: number): boolean {
		const isInside = x >= 0 && y >= 0 && x < IMAGE_SIZE && y < IMAGE_SIZE;
		const entry = this.ready.get(landmark);
		if (!isInside || typeof entry !== 'object') return false;
		return entry.solid[Math.floor(y) * IMAGE_SIZE + Math.floor(x)] === 1;
	}

	/** Prepares everything again, after the art folder or settings change. */
	clear(): void {
		this.ready.clear();
		this.onReady();
	}

	/**
	 * Finds a prepared picture, or starts preparing it.
	 *
	 * Args:
	 *   key: What to remember it as.
	 *   id: The picture's ID.
	 *   settings: How to fit it.
	 *
	 * Returns:
	 *   The picture, or null if it isn't ready.
	 */
	private find(key: string, id: string, settings: PackSettings): Ready | null {
		const entry = this.ready.get(key);
		if (typeof entry === 'object') return entry;
		if (!entry) {
			this.ready.set(key, 'loading');
			void this.prepare(key, id, settings);
		}
		return null;
	}

	/**
	 * Loads and fits a picture, then asks for the map to be drawn again.
	 *
	 * Args:
	 *   key: What to remember it as.
	 *   id: The picture's ID.
	 *   settings: How to fit it.
	 */
	private async prepare(
		key: string,
		id: string,
		settings: PackSettings,
	): Promise<void> {
		let result: Ready | 'missing' = 'missing';
		try {
			const image = await this.library.open(id);
			if (image) result = fitImage(image, settings) ?? 'missing';
		} catch {
			// The file is damaged, or isn't really a picture.
		}
		this.ready.set(key, result);
		this.onReady();
	}
}

/**
 * Creates a canvas.
 *
 * Args:
 *   width: Its width.
 *   height: Its height.
 *
 * Returns:
 *   The canvas and its context.
 */
function makeCanvas(
	width: number,
	height: number,
): [HTMLCanvasElement, CanvasRenderingContext2D] {
	const canvas = createEl('canvas');
	canvas.width = width;
	canvas.height = height;
	const context = canvas.getContext('2d', { willReadFrequently: true });
	return [canvas, context as CanvasRenderingContext2D];
}

/**
 * Measures a picture's solid part.
 *
 * Args:
 *   image: The picture.
 *
 * Returns:
 *   The shape in the picture's own pixels, or null if it is empty.
 */
function measureImage(image: HTMLImageElement): Shape | null {
	const { naturalWidth, naturalHeight } = image;
	const longest = Math.max(naturalWidth, naturalHeight);
	const scale = Math.min(1, MEASURE_SIZE / longest);
	const width = Math.max(1, Math.round(naturalWidth * scale));
	const height = Math.max(1, Math.round(naturalHeight * scale));
	const [, context] = makeCanvas(width, height);
	context.drawImage(image, 0, 0, width, height);
	const { data } = context.getImageData(0, 0, width, height);
	const shape = measure(findSolid(data), width);
	return (
		shape && {
			left: shape.left / scale,
			top: shape.top / scale,
			width: shape.width / scale,
			height: shape.height / scale,
			base: shape.base / scale,
		}
	);
}

/**
 * Draws a picture so that it stands on a tile.
 *
 * Args:
 *   image: The picture.
 *   settings: The pack's adjustments.
 *
 * Returns:
 *   The finished picture, or null if it is empty.
 */
export function fitImage(
	image: HTMLImageElement,
	settings: PackSettings,
): Ready | null {
	const shape = measureImage(image);
	if (!shape) return null;
	const size = { width: image.naturalWidth, height: image.naturalHeight };
	const { left, top, width, height } = fitPicture(size, shape, settings);
	const [canvas, context] = makeCanvas(IMAGE_SIZE, IMAGE_SIZE);
	// Blurring would spoil pixel art, which is usually small and enlarged.
	context.imageSmoothingEnabled = width < size.width * 1.5;
	context.imageSmoothingQuality = 'high';
	context.drawImage(image, left, top, width, height);
	const { data } = context.getImageData(0, 0, IMAGE_SIZE, IMAGE_SIZE);
	return { canvas, solid: findSolid(data) };
}
