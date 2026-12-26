/** Which part of the map is visible. It pans and zooms, but never turns. */

import type { Point } from './projection';

const MIN_ZOOM = 0.12;
const MAX_ZOOM = 1.4;
const FLIGHT_MS = 380;

/** What is saved so the map reopens where you left it. */
export interface SavedView {
	x: number;
	y: number;
	zoom: number;
}

/** A smooth move between two positions. */
interface Flight {
	from: SavedView;
	to: SavedView;
	startedAt: number;
}

/**
 * Keeps a number inside a range.
 *
 * Args:
 *   value: The number.
 *   low: The smallest allowed value.
 *   high: The largest allowed value.
 *
 * Returns:
 *   The closest allowed value.
 */
function clamp(value: number, low: number, high: number): number {
	return Math.min(high, Math.max(low, value));
}

/** Tracks the visible area and converts between map and screen. */
export class Camera {
	private view: SavedView = { x: 0, y: 0, zoom: 0.5 };
	private flight: Flight | null = null;
	private width = 1;
	private height = 1;

	/** How much the map is enlarged, where 1 is the images' own size. */
	get zoom(): number {
		return this.view.zoom;
	}

	/** Whether a smooth move is in progress. */
	get isFlying(): boolean {
		return this.flight !== null;
	}

	/** The current view, to be saved. */
	get saved(): SavedView {
		return { ...(this.flight?.to ?? this.view) };
	}

	/**
	 * Jumps to a view.
	 *
	 * Args:
	 *   view: Where to go.
	 */
	restore(view: SavedView): void {
		this.flight = null;
		this.view = { ...view, zoom: clamp(view.zoom, MIN_ZOOM, MAX_ZOOM) };
	}

	/**
	 * Tells the camera how large the screen area is. The map stays still, so
	 * opening a panel doesn't slide landmarks away from your finger.
	 *
	 * Args:
	 *   width: Width in screen pixels.
	 *   height: Height in screen pixels.
	 */
	resize(width: number, height: number): void {
		if (this.width > 1 && !this.flight) {
			this.view.x += (width - this.width) / 2 / this.view.zoom;
			this.view.y += (height - this.height) / 2 / this.view.zoom;
		}
		this.width = width;
		this.height = height;
	}

	/**
	 * Converts a map position to a screen position.
	 *
	 * Args:
	 *   point: The map position.
	 *
	 * Returns:
	 *   The screen position.
	 */
	toScreen({ x, y }: Point): Point {
		return {
			x: (x - this.view.x) * this.view.zoom + this.width / 2,
			y: (y - this.view.y) * this.view.zoom + this.height / 2,
		};
	}

	/**
	 * Converts a screen position to a map position.
	 *
	 * Args:
	 *   point: The screen position.
	 *
	 * Returns:
	 *   The map position.
	 */
	toMap({ x, y }: Point): Point {
		return {
			x: (x - this.width / 2) / this.view.zoom + this.view.x,
			y: (y - this.height / 2) / this.view.zoom + this.view.y,
		};
	}

	/**
	 * Slides the map.
	 *
	 * Args:
	 *   dx: How far the finger moved right.
	 *   dy: How far the finger moved down.
	 */
	pan(dx: number, dy: number): void {
		this.flight = null;
		this.view.x -= dx / this.view.zoom;
		this.view.y -= dy / this.view.zoom;
	}

	/**
	 * Zooms while keeping one screen position still.
	 *
	 * Args:
	 *   factor: How much to enlarge. Less than 1 zooms out.
	 *   around: The screen position to keep still.
	 */
	zoomBy(factor: number, around: Point): void {
		this.flight = null;
		const before = this.toMap(around);
		this.view.zoom = clamp(this.view.zoom * factor, MIN_ZOOM, MAX_ZOOM);
		const after = this.toMap(around);
		this.view.x += before.x - after.x;
		this.view.y += before.y - after.y;
	}

	/**
	 * Zooms around the middle of the screen.
	 *
	 * Args:
	 *   factor: How much to enlarge. Less than 1 zooms out.
	 */
	zoomAtCenter(factor: number): void {
		this.zoomBy(factor, { x: this.width / 2, y: this.height / 2 });
	}

	/**
	 * Moves smoothly to a map position.
	 *
	 * Args:
	 *   target: The position to center.
	 *   now: The current time, in milliseconds.
	 *   isInstant: True to jump, for people who prefer less motion.
	 */
	flyTo(target: Point, now: number, isInstant: boolean): void {
		const to = { ...target, zoom: Math.max(this.view.zoom, 0.5) };
		if (isInstant) this.restore(to);
		else this.flight = { from: { ...this.view }, to, startedAt: now };
	}

	/**
	 * Shows an area as large as it will fit.
	 *
	 * Args:
	 *   low: The top left corner, in map coordinates.
	 *   high: The bottom right corner.
	 */
	fit(low: Point, high: Point): void {
		const zoom = Math.min(
			this.width / (high.x - low.x),
			this.height / (high.y - low.y),
			0.6,
		);
		this.restore({
			x: (low.x + high.x) / 2,
			y: (low.y + high.y) / 2,
			zoom,
		});
	}

	/**
	 * Advances a smooth move.
	 *
	 * Args:
	 *   now: The current time, in milliseconds.
	 */
	update(now: number): void {
		if (!this.flight) return;
		const { from, to, startedAt } = this.flight;
		const time = clamp((now - startedAt) / FLIGHT_MS, 0, 1);
		const eased = 1 - (1 - time) ** 3;
		const blend = (a: number, b: number): number => a + (b - a) * eased;
		this.view = {
			x: blend(from.x, to.x),
			y: blend(from.y, to.y),
			zoom: blend(from.zoom, to.zoom),
		};
		if (time === 1) this.flight = null;
	}
}
