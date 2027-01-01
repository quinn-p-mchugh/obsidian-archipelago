/** Draws the map onto a canvas. */

import { ANCHOR, IMAGE_SIZE } from '../art/fit';
import { type ImageSet, RUIN } from '../art/images';
import { addCells, type Cell } from '../core/grid';
import { islandLabel } from '../core/labels';
import {
	cellOf,
	type IslandLine,
	type NoteLine,
	notesOn,
} from '../core/realm';
import type { Camera } from './camera';
import { cellToMap, type Point, TILE_WIDTH, tileCorners } from './projection';
import type { Dragged, Scene } from './scene';
import { drawPill, fitText, type Theme } from './text';

/** Below this zoom, titles would cover the landmarks in front of them. */
const TITLE_ZOOM = 0.72;

const POP_MS = 260;

/** A rectangle on the screen that responds to taps. */
export interface Box {
	left: number;
	top: number;
	width: number;
	height: number;
}

/** The parts of a frame that change with the pointer or the clock. */
export interface Frame {
	now: number;
	pointer: Point | null;
	dragged: Dragged | null;
	/** When each newly placed note landed, by note ID. */
	poppedAt: ReadonlyMap<string, number>;
	/** The note under the mouse. Its title shows at any zoom. */
	hoveredId: string | null;
	/** The cell the pointer is over, if a drop or tap there would work. */
	target: Cell | null;
}

/** A note that will be drawn, with its place already worked out. */
interface Standing {
	note: NoteLine;
	center: Point;
	isFaded: boolean;
}

/** Draws scenes. Each frame starts from a blank canvas. */
export class Painter {
	/** Where each island's name was last drawn, by island ID. */
	readonly nameBoxes = new Map<string, Box>();

	constructor(
		private readonly context: CanvasRenderingContext2D,
		private readonly camera: Camera,
		private readonly images: ImageSet,
	) {}

	/**
	 * Draws one frame.
	 *
	 * Args:
	 *   scene: What to show.
	 *   frame: The pointer, drag, and clock.
	 *   theme: Colors and font.
	 *   size: The canvas's size in screen pixels.
	 */
	paint(scene: Scene, frame: Frame, theme: Theme, size: Box): void {
		this.context.fillStyle = theme.sea;
		this.context.fillRect(0, 0, size.width, size.height);
		const standing = this.arrange(scene, frame.dragged, size);
		for (const { center } of standing) this.fillShallows(center, theme);
		for (const { note, center, isFaded } of standing) {
			this.drawGround(note.landmark, center, isFaded ? 0.4 : 1);
		}
		for (const cell of scene.outlined) {
			this.outline(cellToMap(cell), theme.outline, 1.5, [5, 5]);
		}
		if (frame.target) {
			this.outline(cellToMap(frame.target), theme.accent, 3);
		}
		this.markSelection(scene, theme);
		for (const item of standing) this.drawLandmark(scene, frame, item);
		this.drawDragged(scene, frame, theme);
		this.drawWords(scene, standing, frame.hoveredId, theme);
		if (scene.highlightedId) {
			this.pointOut(scene, scene.highlightedId, theme);
		}
	}

	/**
	 * Works out which notes are visible and orders them from back to front.
	 *
	 * Args:
	 *   scene: What to show.
	 *   dragged: What is being dragged. It is drawn faded where it was.
	 *   size: The canvas's size.
	 *
	 * Returns:
	 *   The notes to draw.
	 */
	private arrange(
		scene: Scene,
		dragged: Dragged | null,
		size: Box,
	): Standing[] {
		const margin = IMAGE_SIZE * this.camera.zoom;
		const isVisible = (center: Point): boolean => {
			const { x, y } = this.camera.toScreen(center);
			return (
				x > -margin &&
				y > -margin &&
				x < size.width + margin &&
				y < size.height + margin
			);
		};
		return [...scene.realm.notes.values()]
			.map((note) => ({
				note,
				center: cellToMap(cellOf(scene.realm, note)),
				isFaded:
					dragged?.kind === 'note'
						? dragged.id === note.id
						: dragged?.id === note.on,
			}))
			.filter(({ center }) => isVisible(center))
			.sort((a, b) => a.center.y - b.center.y);
	}

	/**
	 * Draws the light water around a tile.
	 *
	 * Args:
	 *   center: The middle of the tile.
	 *   theme: Colors.
	 */
	private fillShallows(center: Point, theme: Theme): void {
		this.tracePath({ x: center.x, y: center.y + 16 }, 1.22);
		this.context.fillStyle = theme.shallows;
		this.context.fill();
	}

	/**
	 * Outlines a cell.
	 *
	 * Args:
	 *   center: The middle of the cell.
	 *   color: The line's color.
	 *   width: The line's width in screen pixels.
	 *   dash: The dash pattern, if any.
	 */
	private outline(
		center: Point,
		color: string,
		width: number,
		dash: number[] = [],
	): void {
		this.tracePath(center, 0.93);
		this.context.setLineDash(dash);
		this.context.strokeStyle = color;
		this.context.lineWidth = width;
		this.context.stroke();
		this.context.setLineDash([]);
	}

	/**
	 * Traces a tile's outline without drawing it.
	 *
	 * Args:
	 *   center: The middle, in map coordinates.
	 *   scale: Its size, where 1 fills a cell.
	 */
	private tracePath(center: Point, scale: number): void {
		this.context.beginPath();
		for (const corner of tileCorners(center, scale)) {
			const { x, y } = this.camera.toScreen(corner);
			this.context.lineTo(x, y);
		}
		this.context.closePath();
	}

	/**
	 * Draws a picture so that its anchor lands on a map position.
	 *
	 * Args:
	 *   image: The picture, or null to draw nothing while it loads.
	 *   center: The map position.
	 *   opacity: From 0 to 1.
	 *   scale: Extra size, where 1 is normal.
	 */
	private drawImage(
		image: HTMLCanvasElement | null,
		center: Point,
		opacity = 1,
		scale = 1,
	): void {
		if (!image) return;
		const { x, y } = this.camera.toScreen(center);
		const factor = this.camera.zoom * scale;
		this.context.globalAlpha = opacity;
		this.context.drawImage(
			image,
			x - ANCHOR.x * factor,
			y - ANCHOR.y * factor,
			IMAGE_SIZE * factor,
			IMAGE_SIZE * factor,
		);
		this.context.globalAlpha = 1;
	}

	/**
	 * Draws the ground under a landmark, unless its picture includes some.
	 *
	 * Args:
	 *   landmark: The landmark's ID.
	 *   center: The middle of the tile.
	 *   opacity: From 0 to 1.
	 */
	private drawGround(landmark: string, center: Point, opacity: number): void {
		this.drawImage(this.images.ground(landmark), center, opacity);
	}

	/**
	 * Draws a landmark, or a question mark if its picture can't be found.
	 *
	 * Args:
	 *   landmark: The landmark's ID.
	 *   center: The middle of its tile.
	 *   opacity: From 0 to 1.
	 *   scale: Extra size, where 1 is normal.
	 */
	private drawPicture(
		landmark: string,
		center: Point,
		opacity: number,
		scale = 1,
	): void {
		const image = this.images.landmark(landmark);
		this.drawImage(image, center, opacity, scale);
		if (!this.images.isMissing(landmark)) return;
		const { x, y } = this.camera.toScreen(center);
		const size = 90 * this.camera.zoom;
		this.context.globalAlpha = opacity;
		this.context.fillStyle = '#1f2a2c';
		this.context.font = `700 ${size}px sans-serif`;
		this.context.textAlign = 'center';
		this.context.textBaseline = 'alphabetic';
		this.context.fillText('?', x, y + size * 0.2);
		this.context.globalAlpha = 1;
	}

	/**
	 * Draws a placed note's landmark, which pops up when it has just landed.
	 *
	 * Args:
	 *   scene: What to show.
	 *   frame: The clock.
	 *   item: The note.
	 */
	private drawLandmark(scene: Scene, frame: Frame, item: Standing): void {
		const { note, center, isFaded } = item;
		const name = scene.missing.has(note.id) ? RUIN : note.landmark;
		const age = frame.now - (frame.poppedAt.get(note.id) ?? -POP_MS);
		const time = Math.min(1, age / POP_MS);
		const scale = 1 - 0.4 * (1 - time) ** 2 + 0.12 * Math.sin(time * Math.PI);
		this.drawPicture(name, center, isFaded ? 0.3 : 1, scale);
	}

	/**
	 * Outlines the selected landmark or island.
	 *
	 * Args:
	 *   scene: What to show.
	 *   theme: Colors.
	 */
	private markSelection(scene: Scene, theme: Theme): void {
		for (const note of scene.realm.notes.values()) {
			const isSelected =
				note.id === scene.selectedNoteId ||
				note.on === scene.selectedIslandId;
			if (!isSelected) continue;
			this.outline(cellToMap(cellOf(scene.realm, note)), theme.accent, 3);
		}
	}

	/**
	 * Draws what is being moved, or the landmark about to be placed.
	 *
	 * Args:
	 *   scene: What to show.
	 *   frame: The pointer and drag.
	 *   theme: Colors.
	 */
	private drawDragged(scene: Scene, frame: Frame, theme: Theme): void {
		const { dragged, pointer, target } = frame;
		if (dragged?.kind === 'island') {
			this.drawIslandPreview(scene, dragged, theme);
			return;
		}
		if (dragged?.kind === 'note' && pointer) {
			const note = scene.realm.notes.get(dragged.id);
			if (!note) return;
			const { x, y } = this.camera.toMap(pointer);
			this.drawPicture(note.landmark, { x, y: y + 20 }, 0.95, 1.08);
			return;
		}
		if (scene.heldLandmark && target) {
			this.drawGround(scene.heldLandmark, cellToMap(target), 0.55);
			this.drawPicture(scene.heldLandmark, cellToMap(target), 0.75);
		}
	}

	/**
	 * Draws an island where it would land.
	 *
	 * Args:
	 *   scene: What to show.
	 *   dragged: The island and how far it would move.
	 *   theme: Colors.
	 */
	private drawIslandPreview(
		scene: Scene,
		dragged: Extract<Dragged, { kind: 'island' }>,
		theme: Theme,
	): void {
		const { step } = dragged;
		if (!step) return;
		const moved = notesOn(scene.realm, dragged.id)
			.map((note) => ({
				note,
				center: cellToMap(addCells(cellOf(scene.realm, note), step)),
			}))
			.sort((a, b) => a.center.y - b.center.y);
		for (const { note, center } of moved) {
			this.drawGround(note.landmark, center, 0.9);
		}
		for (const { center } of moved) this.outline(center, theme.accent, 2);
		for (const { note, center } of moved) {
			this.drawPicture(note.landmark, center, 0.95);
		}
	}

	/**
	 * Draws note titles and island names.
	 *
	 * Args:
	 *   scene: What to show.
	 *   standing: The visible notes.
	 *   hoveredId: The note under the mouse, if any.
	 *   theme: Colors and font.
	 */
	private drawWords(
		scene: Scene,
		standing: Standing[],
		hoveredId: string | null,
		theme: Theme,
	): void {
		const isClose = this.camera.zoom >= TITLE_ZOOM;
		for (const { note, center } of standing) {
			const isWanted =
				isClose ||
				note.id === hoveredId ||
				note.id === scene.selectedNoteId;
			if (scene.areTitlesShown && isWanted) {
				this.drawTitle(scene, note, center, theme);
			}
		}
		this.nameBoxes.clear();
		for (const island of scene.realm.islands.values()) {
			this.drawIslandName(scene, island, theme);
		}
	}

	/**
	 * Draws one note's title at the foot of its tile.
	 *
	 * Args:
	 *   scene: What to show.
	 *   note: The note.
	 *   center: The middle of its tile.
	 *   theme: Colors and font.
	 */
	private drawTitle(
		scene: Scene,
		note: NoteLine,
		center: Point,
		theme: Theme,
	): void {
		const { x, y } = this.camera.toScreen({
			x: center.x,
			y: center.y + 44,
		});
		this.context.font = `12px ${theme.font}`;
		const room = Math.max(110, TILE_WIDTH * this.camera.zoom - 18);
		const lines = fitText(
			this.context,
			scene.titles.get(note.id) ?? '',
			room,
		);
		drawPill(this.context, lines, { x, y }, 15, {
			fill: theme.titleFill,
			text: theme.titleText,
		});
	}

	/**
	 * Draws an island's name below it, and remembers where for taps.
	 *
	 * Args:
	 *   scene: What to show.
	 *   island: The island.
	 *   theme: Colors and font.
	 */
	private drawIslandName(
		scene: Scene,
		island: IslandLine,
		theme: Theme,
	): void {
		const centers = notesOn(scene.realm, island.island).map((note) =>
			cellToMap(cellOf(scene.realm, note)),
		);
		if (!centers.length) return;
		const xs = centers.map(({ x }) => x);
		const bottom = Math.max(...centers.map(({ y }) => y));
		const { x, y } = this.camera.toScreen({
			x: (Math.min(...xs) + Math.max(...xs)) / 2,
			y: bottom + 118,
		});
		this.context.font = `600 14px ${theme.font}`;
		const name = islandLabel(scene.realm, island.island);
		const lines = fitText(this.context, name, 220, 1);
		const width = drawPill(
			this.context,
			lines,
			{ x, y: y + 6 },
			20,
			{ fill: theme.nameFill, text: theme.nameText },
		);
		const height = 40;
		this.nameBoxes.set(island.island, {
			left: x - width / 2,
			top: y + 6 - height / 2,
			width,
			height,
		});
	}

	/**
	 * Points at one landmark with an outline and an arrow, so that color isn't
	 * the only signal.
	 *
	 * Args:
	 *   scene: What to show.
	 *   noteId: The note to point at.
	 *   theme: Colors.
	 */
	private pointOut(scene: Scene, noteId: string, theme: Theme): void {
		const note = scene.realm.notes.get(noteId);
		if (!note) return;
		const center = cellToMap(cellOf(scene.realm, note));
		this.outline(center, theme.accent, 5);
		const tip = this.camera.toScreen({ x: center.x, y: center.y - 168 });
		this.context.beginPath();
		this.context.moveTo(tip.x, tip.y);
		this.context.lineTo(tip.x - 13, tip.y - 22);
		this.context.lineTo(tip.x + 13, tip.y - 22);
		this.context.closePath();
		this.context.fillStyle = theme.accent;
		this.context.fill();
		this.context.lineWidth = 2;
		this.context.strokeStyle = theme.titleFill;
		this.context.stroke();
	}
}
