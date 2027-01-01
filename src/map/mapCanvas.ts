/** The interactive map: a canvas, its camera, and its gestures. */

import type { ImageSet } from '../art/images';
import { type Cell, cellKey, subtractCells } from '../core/grid';
import {
	cellOf,
	checkPlacement,
	fitIslandMove,
	joinableCells,
} from '../core/realm';
import { placementLabel } from '../core/labels';
import { Camera, type SavedView } from './camera';
import { Gestures } from './gestures';
import { findName, findNoteAt } from './hitTest';
import { type Frame, Painter } from './painter';
import { cellToMap, mapToCell, type Point } from './projection';
import type { Dragged, Hit, Scene } from './scene';
import { readTheme, type Theme } from './text';

/** What the map reports. */
export interface MapEvents {
	onTap(hit: Hit): void;
	onOpen(noteId: string): void;
	onMoveNote(noteId: string, cell: Cell): void;
	onMoveIsland(islandId: string, step: Cell): void;
	/** Shows what a drop or tap will do. Empty when there is nothing to say. */
	onLabel(label: string): void;
}

const EDGE = 44;
const EDGE_SPEED = 9;

/** Draws the map and turns gestures into events. */
export class MapCanvas {
	private readonly canvas: HTMLCanvasElement;
	private readonly context: CanvasRenderingContext2D;
	private readonly camera = new Camera();
	private readonly painter: Painter;
	private readonly gestures: Gestures;
	private readonly observer: ResizeObserver;
	private readonly poppedAt = new Map<string, number>();
	private theme: Theme;
	private dragged: Dragged | null = null;
	private pointer: Point | null = null;
	private size = { left: 0, top: 0, width: 1, height: 1 };
	private frameRequest = 0;
	private canFit = false;

	constructor(
		private readonly parent: HTMLElement,
		private readonly images: ImageSet,
		private scene: Scene,
		private readonly events: MapEvents,
	) {
		this.canvas = parent.createEl('canvas', {
			cls: 'archipelago-canvas',
			attr: { role: 'img', 'aria-label': 'Map of your notes' },
		});
		this.context = this.canvas.getContext('2d') as CanvasRenderingContext2D;
		this.painter = new Painter(this.context, this.camera, images);
		this.theme = readTheme(parent);
		this.gestures = new Gestures(this.canvas, {
			onTap: (point) => this.tap(point),
			onDoubleTap: (point) => this.open(point),
			onHover: (point) => this.hover(point),
			onPan: (dx, dy) => this.changeCamera(() => this.camera.pan(dx, dy)),
			onZoom: (factor, around) => {
				this.changeCamera(() => this.camera.zoomBy(factor, around));
			},
			onLift: (point) => this.lift(point),
			onDrag: (point) => this.drag(point),
			onDrop: (point) => this.drop(point),
			onCancelDrag: () => this.endDrag(),
		});
		this.observer = new ResizeObserver(() => this.resize());
		this.observer.observe(parent);
		this.resize();
	}

	/** The current view, to be saved. */
	get view(): SavedView {
		return this.camera.saved;
	}

	/** Stops drawing and listening. */
	destroy(): void {
		window.cancelAnimationFrame(this.frameRequest);
		this.observer.disconnect();
		this.gestures.destroy();
		this.canvas.remove();
	}

	/**
	 * Shows something new.
	 *
	 * Args:
	 *   scene: What to show.
	 */
	setScene(scene: Scene): void {
		this.scene = scene;
		// The note or island being dragged may have gone, such as after a sync.
		const { notes, islands } = scene.realm;
		const id = this.dragged?.id;
		if (id !== undefined && !notes.has(id) && !islands.has(id)) {
			this.endDrag();
		}
		this.requestDraw();
	}

	/** Reads the colors again after the theme changes. */
	refreshTheme(): void {
		this.theme = readTheme(this.parent);
		this.requestDraw();
	}

	/**
	 * Makes a landmark pop up, as it does when it has just been placed.
	 *
	 * Args:
	 *   noteId: The note.
	 */
	pop(noteId: string): void {
		if (prefersLessMotion()) return;
		this.poppedAt.set(noteId, performance.now());
		this.requestDraw();
	}

	/**
	 * Goes back to a saved view.
	 *
	 * Args:
	 *   view: The saved view, or null to show everything.
	 */
	restoreView(view: SavedView | null): void {
		if (view) this.changeCamera(() => this.camera.restore(view));
		else this.fitAll();
	}

	/**
	 * Zooms around the middle of the map.
	 *
	 * Args:
	 *   factor: How much to enlarge. Less than 1 zooms out.
	 */
	zoom(factor: number): void {
		this.changeCamera(() => this.camera.zoomAtCenter(factor));
	}

	/**
	 * Moves smoothly to a note.
	 *
	 * Args:
	 *   noteId: The note to center.
	 */
	flyToNote(noteId: string): void {
		const note = this.scene.realm.notes.get(noteId);
		if (!note) return;
		const { x, y } = cellToMap(cellOf(this.scene.realm, note));
		this.camera.flyTo(
			{ x, y: y - 30 },
			performance.now(),
			prefersLessMotion(),
		);
		this.requestDraw();
	}

	/** Shows every island at once. */
	fitAll(): void {
		if (this.size.width <= 1) {
			this.canFit = true;
			return;
		}
		const { realm } = this.scene;
		const centers = [...realm.notes.values()].map((note) =>
			cellToMap(cellOf(realm, note)),
		);
		if (!centers.length) centers.push({ x: 0, y: 0 });
		const xs = centers.map(({ x }) => x);
		const ys = centers.map(({ y }) => y);
		this.changeCamera(() =>
			this.camera.fit(
				{ x: Math.min(...xs) - 180, y: Math.min(...ys) - 230 },
				{ x: Math.max(...xs) + 180, y: Math.max(...ys) + 190 },
			),
		);
	}

	/**
	 * Matches the canvas to its container and the screen's sharpness. Call it
	 * after changing the layout, so taps never land on an outdated map.
	 */
	resize(): void {
		const { clientWidth, clientHeight } = this.parent;
		if (!clientWidth || !clientHeight) return;
		const ratio = window.devicePixelRatio || 1;
		const width = Math.round(clientWidth * ratio);
		const height = Math.round(clientHeight * ratio);
		const isSame =
			this.canvas.width === width &&
			this.canvas.height === height &&
			this.size.width === clientWidth;
		if (isSame) return;
		this.canvas.width = width;
		this.canvas.height = height;
		this.context.setTransform(ratio, 0, 0, ratio, 0, 0);
		this.size = {
			left: 0,
			top: 0,
			width: clientWidth,
			height: clientHeight,
		};
		this.camera.resize(clientWidth, clientHeight);
		if (this.canFit) {
			this.canFit = false;
			this.fitAll();
		}
		this.keepInView();
		this.draw(performance.now());
	}

	/**
	 * Moves the map if a panel now covers the landmark you're looking at.
	 */
	private keepInView(): void {
		const { highlightedId, selectedNoteId, realm } = this.scene;
		const note = realm.notes.get(highlightedId ?? selectedNoteId ?? '');
		if (!note) return;
		const { x, y } = this.camera.toScreen(cellToMap(cellOf(realm, note)));
		const { width, height } = this.size;
		const isInView = x > 40 && y > 90 && x < width - 40 && y < height - 40;
		if (highlightedId || !isInView) this.flyToNote(note.id);
	}

	/**
	 * Changes the camera and redraws.
	 *
	 * Args:
	 *   change: What to do to the camera.
	 */
	private changeCamera(change: () => void): void {
		change();
		this.requestDraw();
	}

	/** Draws on the next frame, once, however often it is called. */
	private requestDraw(): void {
		if (this.frameRequest) return;
		this.frameRequest = window.requestAnimationFrame((now) => {
			this.frameRequest = 0;
			this.draw(now);
		});
	}

	/**
	 * Draws one frame, and asks for another while something is moving.
	 *
	 * Args:
	 *   now: The current time, in milliseconds.
	 */
	private draw(now: number): void {
		this.camera.update(now);
		const isAtEdge = this.panAtEdge();
		for (const [id, startedAt] of this.poppedAt) {
			if (now - startedAt > 400) this.poppedAt.delete(id);
		}
		const frame: Frame = {
			now,
			pointer: this.pointer,
			dragged: this.dragged,
			poppedAt: this.poppedAt,
			hoveredId: this.findHovered(),
			target: this.findTarget(),
		};
		this.painter.paint(this.sceneWithOutlines(), frame, this.theme, this.size);
		if (this.camera.isFlying || this.poppedAt.size || isAtEdge) {
			this.requestDraw();
		}
	}

	/**
	 * Outlines the spaces a lifted note could join.
	 *
	 * Returns:
	 *   The scene to paint.
	 */
	private sceneWithOutlines(): Scene {
		if (this.dragged?.kind !== 'note') return this.scene;
		const outlined = joinableCells(this.scene.realm, this.dragged.id);
		return { ...this.scene, outlined };
	}

	/**
	 * Pans when something is dragged to the edge of the map.
	 *
	 * Returns:
	 *   True if the map is panning.
	 */
	private panAtEdge(): boolean {
		if (!this.dragged || !this.pointer) return false;
		const push = (position: number, length: number): number => {
			if (position < EDGE) return EDGE_SPEED;
			return position > length - EDGE ? -EDGE_SPEED : 0;
		};
		const dx = push(this.pointer.x, this.size.width);
		const dy = push(this.pointer.y, this.size.height);
		if (!dx && !dy) return false;
		this.camera.pan(dx, dy);
		this.updateDrag(this.pointer);
		return true;
	}

	/**
	 * Finds the cell under a screen position.
	 *
	 * Args:
	 *   point: The screen position.
	 *
	 * Returns:
	 *   The cell.
	 */
	private cellAt(point: Point): Cell {
		return mapToCell(this.camera.toMap(point));
	}

	/**
	 * Finds what is under a screen position.
	 *
	 * Args:
	 *   point: The screen position.
	 *
	 * Returns:
	 *   The cell, and the note or island name that is there.
	 */
	private hitTest(point: Point): Hit {
		const islandId = findName(this.painter.nameBoxes, point);
		return {
			cell: this.cellAt(point),
			noteId: islandId
				? null
				: findNoteAt(this.scene, this.images, this.camera.toMap(point)),
			islandId,
		};
	}

	/**
	 * Finds the note under the mouse, so its title can show.
	 *
	 * Returns:
	 *   The note's ID, or null.
	 */
	private findHovered(): string | null {
		const isBusy = this.dragged || this.scene.heldLandmark;
		if (!this.pointer || isBusy) return null;
		return this.hitTest(this.pointer).noteId;
	}

	/**
	 * Finds the cell to mark under the pointer.
	 *
	 * Returns:
	 *   The cell, or null if nothing can go there.
	 */
	private findTarget(): Cell | null {
		if (!this.pointer || this.dragged?.kind === 'island') return null;
		if (!this.dragged && !this.scene.heldLandmark) return null;
		const cell = this.cellAt(this.pointer);
		const { kind } = checkPlacement(
			this.scene.realm,
			cell,
			this.dragged?.id,
		);
		return kind === 'join' || kind === 'new' ? cell : null;
	}

	/**
	 * Reports a tap.
	 *
	 * Args:
	 *   point: Where it happened.
	 */
	private tap(point: Point): void {
		this.events.onTap(this.hitTest(point));
	}

	/**
	 * Reports a double-click on a landmark.
	 *
	 * Args:
	 *   point: Where it happened.
	 */
	private open(point: Point): void {
		const { noteId } = this.hitTest(point);
		if (noteId && !this.scene.heldLandmark) this.events.onOpen(noteId);
		else this.tap(point);
	}

	/**
	 * Follows the mouse, and says what a click would do while placing.
	 *
	 * Args:
	 *   point: Where the mouse is, or null when it leaves.
	 */
	private hover(point: Point | null): void {
		if (this.dragged) return;
		this.pointer = point;
		this.requestDraw();
		if (!this.scene.heldLandmark) return;
		this.events.onLabel(point ? this.describe(point) : '');
	}

	/**
	 * Says what putting a note at a point would do.
	 *
	 * Args:
	 *   point: The screen position.
	 *
	 * Returns:
	 *   The label.
	 */
	private describe(point: Point): string {
		const { realm } = this.scene;
		const id = this.dragged?.kind === 'note' ? this.dragged.id : undefined;
		const from = id === undefined ? undefined : realm.notes.get(id)?.on;
		const placement = checkPlacement(realm, this.cellAt(point), id);
		return placementLabel(realm, placement, from);
	}

	/**
	 * Picks up a landmark, or an island by its name.
	 *
	 * Args:
	 *   point: Where the press began.
	 *
	 * Returns:
	 *   True if something was picked up.
	 */
	private lift(point: Point): boolean {
		if (!this.scene.areTitlesShown) return false;
		const { noteId, islandId, cell } = this.hitTest(point);
		if (islandId) {
			this.dragged = {
				kind: 'island',
				id: islandId,
				grabbedAt: cell,
				step: { q: 0, r: 0 },
			};
		} else if (noteId) {
			this.dragged = { kind: 'note', id: noteId };
		} else {
			return false;
		}
		navigator.vibrate?.(15);
		this.drag(point);
		return true;
	}

	/**
	 * Follows the pointer with whatever is lifted.
	 *
	 * Args:
	 *   point: Where the pointer is.
	 */
	private drag(point: Point): void {
		this.pointer = point;
		this.updateDrag(point);
		this.requestDraw();
	}

	/**
	 * Works out where the lifted thing would land.
	 *
	 * Args:
	 *   point: Where the pointer is.
	 */
	private updateDrag(point: Point): void {
		if (this.dragged?.kind === 'island') {
			const { id, grabbedAt } = this.dragged;
			const wanted = subtractCells(this.cellAt(point), grabbedAt);
			this.dragged.step = fitIslandMove(this.scene.realm, id, wanted);
			this.events.onLabel(
				this.dragged.step ? 'Move island here' : 'No room here',
			);
		} else {
			this.events.onLabel(this.describe(point));
		}
	}

	/**
	 * Lets go of whatever is lifted.
	 *
	 * Args:
	 *   point: Where it was released.
	 */
	private drop(point: Point): void {
		this.updateDrag(point);
		const { dragged } = this;
		const cell = this.cellAt(point);
		this.endDrag();
		if (dragged?.kind === 'note') this.dropNote(dragged.id, cell);
		if (dragged?.kind === 'island' && dragged.step) {
			const { q, r } = dragged.step;
			if (q || r) this.events.onMoveIsland(dragged.id, dragged.step);
		}
	}

	/**
	 * Reports a dropped note, unless it is back where it started.
	 *
	 * Args:
	 *   noteId: The note.
	 *   cell: Where it was dropped.
	 */
	private dropNote(noteId: string, cell: Cell): void {
		const { realm } = this.scene;
		const note = realm.notes.get(noteId);
		if (!note || cellKey(cellOf(realm, note)) === cellKey(cell)) return;
		this.events.onMoveNote(noteId, cell);
	}

	/** Stops dragging without moving anything. */
	private endDrag(): void {
		this.dragged = null;
		this.pointer = null;
		this.events.onLabel('');
		this.requestDraw();
	}
}

/**
 * Checks whether the device asks for less motion.
 *
 * Returns:
 *   True if animations should be skipped.
 */
function prefersLessMotion(): boolean {
	return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
