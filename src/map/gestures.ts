/**
 * Turns mouse, touch, and pen input into map gestures. On touch screens, a
 * drag pans and only a long press lifts something, so notes don't move by
 * accident.
 */

import type { Point } from './projection';

/** What the map does in response to gestures. Points are in the canvas. */
export interface GestureHandlers {
	onTap(point: Point): void;
	onDoubleTap(point: Point): void;
	onHover(point: Point | null): void;
	onPan(dx: number, dy: number): void;
	onZoom(factor: number, around: Point): void;
	/** Tries to pick up what is at a point, and says if it worked. */
	onLift(point: Point): boolean;
	onDrag(point: Point): void;
	onDrop(point: Point): void;
	onCancelDrag(): void;
}

const LONG_PRESS_MS = 400;
const SLOP = 8;
const DOUBLE_TAP_MS = 350;

/** Obsidian opens its sidebars with swipes that start this close to the edge. */
const EDGE_WIDTH = 24;

type State = 'idle' | 'pressed' | 'panning' | 'dragging' | 'pinching';

/** Watches one canvas for gestures. */
export class Gestures {
	private readonly pointers = new Map<number, Point>();
	private state: State = 'idle';
	private start: Point = { x: 0, y: 0 };
	private last: Point = { x: 0, y: 0 };
	private longPress = 0;
	private lastTapAt = -Infinity;
	private readonly listeners = new AbortController();

	constructor(
		private readonly canvas: HTMLCanvasElement,
		private readonly handlers: GestureHandlers,
	) {
		const options = { signal: this.listeners.signal };
		const listen = <K extends keyof HTMLElementEventMap>(
			type: K,
			handle: (event: HTMLElementEventMap[K]) => void,
		): void => canvas.addEventListener(type, handle, options);
		listen('pointerdown', (event) => this.press(event));
		listen('pointermove', (event) => this.move(event));
		listen('pointerup', (event) => this.release(event));
		listen('pointercancel', (event) => this.cancel(event));
		listen('pointerleave', () => this.handlers.onHover(null));
		listen('wheel', (event) => this.scroll(event));
		listen('contextmenu', (event) => event.preventDefault());
		for (const type of ['touchstart', 'touchmove'] as const) {
			listen(type, keepFromSidebars);
		}
	}

	/** Stops watching. */
	destroy(): void {
		window.clearTimeout(this.longPress);
		this.listeners.abort();
	}

	/**
	 * Finds where an event happened inside the canvas.
	 *
	 * Args:
	 *   event: A mouse, wheel, or pointer event.
	 *
	 * Returns:
	 *   The position in screen pixels from the canvas's corner.
	 */
	private locate(event: MouseEvent): Point {
		const box = this.canvas.getBoundingClientRect();
		return { x: event.clientX - box.left, y: event.clientY - box.top };
	}

	/**
	 * Starts a gesture, or a pinch if a second finger lands.
	 *
	 * Args:
	 *   event: The press.
	 */
	private press(event: PointerEvent): void {
		if (event.button !== 0) return;
		if (event.pointerType === 'touch' && isNearEdge(event.clientX)) return;
		const point = this.locate(event);
		this.canvas.setPointerCapture(event.pointerId);
		this.pointers.set(event.pointerId, point);
		window.clearTimeout(this.longPress);
		if (this.pointers.size > 1) {
			if (this.state === 'dragging') this.handlers.onCancelDrag();
			this.state = 'pinching';
			return;
		}
		this.state = 'pressed';
		this.start = point;
		this.last = point;
		if (event.pointerType === 'touch') {
			this.longPress = window.setTimeout(
				() => this.lift(),
				LONG_PRESS_MS,
			);
		}
	}

	/** Picks up what is under the press, if anything is there. */
	private lift(): void {
		if (this.state !== 'pressed') return;
		if (this.handlers.onLift(this.start)) this.state = 'dragging';
	}

	/**
	 * Continues a gesture.
	 *
	 * Args:
	 *   event: The movement.
	 */
	private move(event: PointerEvent): void {
		const point = this.locate(event);
		if (!this.pointers.has(event.pointerId)) {
			if (event.pointerType !== 'touch') this.handlers.onHover(point);
			return;
		}
		if (this.state === 'pinching') {
			this.pinch(event.pointerId, point);
			return;
		}
		this.pointers.set(event.pointerId, point);
		if (this.state === 'pressed') this.beginMove(event, point);
		if (this.state === 'panning') {
			this.handlers.onPan(point.x - this.last.x, point.y - this.last.y);
		}
		if (this.state === 'dragging') this.handlers.onDrag(point);
		this.last = point;
	}

	/**
	 * Decides whether a press has become a pan or a drag.
	 *
	 * Args:
	 *   event: The movement.
	 *   point: Where the pointer is now.
	 */
	private beginMove(event: PointerEvent, point: Point): void {
		if (distance(point, this.start) < SLOP) return;
		window.clearTimeout(this.longPress);
		const isLifted =
			event.pointerType !== 'touch' && this.handlers.onLift(this.start);
		this.state = isLifted ? 'dragging' : 'panning';
	}

	/**
	 * Zooms and slides with two fingers.
	 *
	 * Args:
	 *   id: The finger that moved.
	 *   point: Where it is now.
	 */
	private pinch(id: number, point: Point): void {
		const other = [...this.pointers].find(([key]) => key !== id)?.[1];
		const before = this.pointers.get(id);
		this.pointers.set(id, point);
		if (!other || !before) return;
		const oldMiddle = middle(before, other);
		const newMiddle = middle(point, other);
		const oldSpan = Math.max(distance(before, other), 1);
		this.handlers.onPan(
			newMiddle.x - oldMiddle.x,
			newMiddle.y - oldMiddle.y,
		);
		this.handlers.onZoom(distance(point, other) / oldSpan, newMiddle);
	}

	/**
	 * Ends a gesture.
	 *
	 * Args:
	 *   event: The release.
	 */
	private release(event: PointerEvent): void {
		if (!this.pointers.delete(event.pointerId)) return;
		window.clearTimeout(this.longPress);
		const point = this.locate(event);
		if (this.state === 'dragging') this.handlers.onDrop(point);
		if (this.state === 'pressed') this.tap(event, point);
		// After a pinch, wait for every finger to lift before starting again.
		if (this.pointers.size === 0) this.state = 'idle';
	}

	/**
	 * Reports a tap, or a second quick tap.
	 *
	 * Args:
	 *   event: The release.
	 *   point: Where it happened.
	 */
	private tap(event: PointerEvent, point: Point): void {
		const isDouble =
			event.pointerType === 'mouse' &&
			event.timeStamp - this.lastTapAt < DOUBLE_TAP_MS;
		this.lastTapAt = isDouble ? -Infinity : event.timeStamp;
		if (isDouble) this.handlers.onDoubleTap(point);
		else this.handlers.onTap(point);
	}

	/**
	 * Gives up on a gesture, such as when a phone call interrupts.
	 *
	 * Args:
	 *   event: The cancellation.
	 */
	private cancel(event: PointerEvent): void {
		this.pointers.delete(event.pointerId);
		window.clearTimeout(this.longPress);
		if (this.state === 'dragging') this.handlers.onCancelDrag();
		this.state = this.pointers.size ? 'pinching' : 'idle';
	}

	/**
	 * Pans with the wheel, or zooms if Ctrl or Cmd is held.
	 *
	 * Args:
	 *   event: The wheel event.
	 */
	private scroll(event: WheelEvent): void {
		event.preventDefault();
		if (event.ctrlKey || event.metaKey) {
			const factor = Math.exp(-event.deltaY * 0.004);
			this.handlers.onZoom(factor, this.locate(event));
		} else {
			this.handlers.onPan(-event.deltaX, -event.deltaY);
		}
	}
}

/**
 * Keeps a touch on the map from reaching Obsidian's sidebar swipe, unless it
 * starts at the edge of the screen.
 *
 * Args:
 *   event: The touch.
 */
function keepFromSidebars(event: TouchEvent): void {
	const touch = event.touches[0];
	if (touch && !isNearEdge(touch.clientX)) event.stopPropagation();
}

/**
 * Checks whether a touch belongs to Obsidian's sidebar swipe.
 *
 * Args:
 *   x: The distance from the left of the window.
 *
 * Returns:
 *   True close to the left or right edge.
 */
function isNearEdge(x: number): boolean {
	return x < EDGE_WIDTH || x > window.innerWidth - EDGE_WIDTH;
}

/**
 * Measures the distance between two points.
 *
 * Args:
 *   a: The first point.
 *   b: The second point.
 *
 * Returns:
 *   The distance.
 */
function distance(a: Point, b: Point): number {
	return Math.hypot(a.x - b.x, a.y - b.y);
}

/**
 * Finds the point halfway between two others.
 *
 * Args:
 *   a: The first point.
 *   b: The second point.
 *
 * Returns:
 *   The middle.
 */
function middle(a: Point, b: Point): Point {
	return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}
