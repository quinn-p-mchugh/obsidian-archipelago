/** Placing notes one after another. The next note is always in your hand. */

import { Notice } from 'obsidian';
import {
	currentStep,
	finishStep,
} from '../core/comparison';
import { nameIsland, placeNote, renameIsland } from '../core/edits';
import { placementLabel } from '../core/labels';
import { suggestLandmark } from '../core/landmarks';
import {
	checkPlacement,
	findByPath,
	joinableCells,
} from '../core/realm';
import type { Hit, Scene } from '../map/scene';
import { folderNameOf, listNotes, readExcerpt, titleOf } from '../vault/notes';
import {
	type Activity,
	addButton,
	addTextBox,
	countNotes,
	type MapHost,
} from './activity';
import { addLandmarkButton } from './landmarkButton';
import { startWalk } from './walking';

const EXCERPT_LENGTH = 90;

/** How many notes to place before the instructions go away. */
const LESSONS = 2;

/**
 * Lists the notes that are waiting to be placed. While a comparison is being
 * set up, only its map notes are offered. Its list notes are held back until
 * it ends.
 *
 * Args:
 *   host: The map view.
 *
 * Returns:
 *   The paths, in order.
 */
export function listHarbor(host: MapHost): string[] {
	const { store, data, app } = host;
	const { comparison } = data.current;
	const isUnplaced = (path: string): boolean =>
		!findByPath(store.realm, path);
	const step = comparison && currentStep(comparison);
	if (step === 'place') return comparison?.mapNotes.filter(isUnplaced) ?? [];
	const held = new Set(step ? comparison?.listNotes : []);
	return listNotes(app, store.folder)
		.map(({ path }) => path)
		.filter((path) => isUnplaced(path) && !held.has(path));
}

/** Deals notes from the harbor onto the map. */
export class Placing implements Activity {
	/** Skipped notes, which go to the back of the line. */
	private readonly skipped: string[] = [];
	private readonly placedPaths: string[] = [];
	private inHand: string | undefined;
	private landmark = '';
	private why = '';
	/** The island started by the last note, so it can be named. */
	private newIslandId: string | null = null;

	/** Whether these notes were dealt for a comparison. */
	private readonly isForComparison: boolean;

	constructor(private readonly host: MapHost) {
		this.isForComparison = this.isComparing;
		host.data.startTimer();
		this.takeNext();
	}

	/** Whether the comparison is still waiting for its map notes. */
	private get isComparing(): boolean {
		const { comparison } = this.host.data.current;
		return comparison !== null && currentStep(comparison) === 'place';
	}

	/** The waiting notes, with skipped ones last. */
	private get line(): string[] {
		// Once the comparison has its notes, don't go on to deal the others.
		if (this.isForComparison && !this.isComparing) return [];
		const waiting = listHarbor(this.host);
		const isSkipped = new Set(this.skipped);
		return [
			...waiting.filter((path) => !isSkipped.has(path)),
			...this.skipped.filter((path) => waiting.includes(path)),
		];
	}

	/** Picks up the next note and suggests a landmark for it. */
	private takeNext(): void {
		this.inHand = this.line[0];
		this.landmark = suggestLandmark(
			this.host.store.realm,
			this.host.library.packs,
		);
		this.why = '';
	}

	/**
	 * Places the note in hand, or explains why it can't go there.
	 *
	 * Args:
	 *   hit: What was tapped.
	 */
	handleTap({ cell }: Hit): void {
		const { store } = this.host;
		if (this.inHand === undefined) return;
		const path = this.inHand;
		const placement = checkPlacement(store.realm, cell);
		const { landmark, why } = this;
		const islandName = nameIsland(store.realm, folderNameOf(path));
		const change = placeNote(
			store.realm,
			{ path, landmark, why },
			cell,
			islandName,
		);
		if (!store.edit(change)) {
			new Notice(placementLabel(store.realm, placement));
			return;
		}
		const placed = findByPath(store.realm, path);
		if (placed) this.host.map.pop(placed.id);
		this.newIslandId = placement.kind === 'new' ? (placed?.on ?? null) : null;
		this.placedPaths.push(path);
		void this.countComparison();
		this.takeNext();
		this.host.refresh();
	}

	/** Records time, and ends the comparison's first step on the last note. */
	private async countComparison(): Promise<void> {
		if (!this.isComparing) return;
		const { data } = this.host;
		const isLast = listHarbor(this.host).length === 0;
		await data.countTime('place');
		if (!isLast) return;
		await data.updateComparison((it) => finishStep(it, 'place', Date.now()));
		this.host.refresh();
	}

	/**
	 * Outlines the spaces beside islands.
	 *
	 * Args:
	 *   scene: The scene to adjust.
	 *
	 * Returns:
	 *   The adjusted scene.
	 */
	decorate(scene: Scene): Scene {
		if (this.inHand === undefined) return scene;
		return {
			...scene,
			outlined: joinableCells(scene.realm),
			heldLandmark: this.landmark,
		};
	}

	/**
	 * Shows the note in hand, or a summary when none are left.
	 *
	 * Args:
	 *   panel: Where to draw it.
	 */
	renderPanel(panel: HTMLElement): void {
		// An undo or a rename can change which notes are waiting.
		const { line } = this;
		if (this.inHand === undefined || !line.includes(this.inHand)) {
			this.takeNext();
		}
		if (this.inHand === undefined) this.renderSummary(panel);
		else this.renderHand(panel, this.inHand, line.length);
	}

	/**
	 * Shows the note in hand.
	 *
	 * Args:
	 *   panel: Where to draw it.
	 *   path: The note.
	 *   count: How many are waiting, including this one.
	 */
	private renderHand(panel: HTMLElement, path: string, count: number): void {
		panel.createEl('p', {
			text: `In your hand. ${countNotes(count)} to place.`,
			cls: 'archipelago-muted',
		});
		panel.createEl('h3', { text: titleOf(path) });
		const excerpt = panel.createEl('p', { cls: 'archipelago-muted' });
		void readExcerpt(this.host.app, path, EXCERPT_LENGTH).then((text) =>
			excerpt.setText(text),
		);
		if (this.placedPaths.length < LESSONS) {
			panel.createEl('p', {
				text: 'Tap a space beside an island, or tap open sea to start a new one.',
			});
		}
		addLandmarkButton(panel, this.host, this.landmark, (landmark) => {
			this.landmark = landmark;
			this.host.refresh();
		});
		const why = addTextBox(
			panel,
			'Why here? (optional)',
			this.why,
			(value) => {
				this.why = value.trim();
			},
		);
		// Tapping the map can place the note before the box reports a change.
		why.addEventListener('input', () => {
			this.why = why.value.trim();
		});
		this.renderIslandName(panel);
		const buttons = panel.createDiv({ cls: 'archipelago-buttons' });
		addButton(buttons, 'Skip for now', () => this.skip(path));
		addButton(buttons, 'Stop placing', () => {
			this.inHand = undefined;
			this.finish();
		});
	}

	/**
	 * Offers to name an island that was just started.
	 *
	 * Args:
	 *   panel: Where to add the box.
	 */
	private renderIslandName(panel: HTMLElement): void {
		const { store } = this.host;
		const islandId = this.newIslandId;
		const island = islandId ? store.realm.islands.get(islandId) : undefined;
		if (!island) return;
		addTextBox(panel, 'Name of the new island', island.name, (name) => {
			store.edit(renameIsland(store.realm, island.island, name));
		});
	}

	/**
	 * Sends a note to the back of the line.
	 *
	 * Args:
	 *   path: The note.
	 */
	private skip(path: string): void {
		const index = this.skipped.indexOf(path);
		if (index !== -1) this.skipped.splice(index, 1);
		this.skipped.push(path);
		this.takeNext();
		this.host.refresh();
	}

	/** Leaves, or shows the summary if anything was placed. */
	private finish(): void {
		if (this.isComparing || !this.placedPaths.length) this.host.browse();
		else this.host.start(new PlacedSummary(this.host, this.placedPaths));
	}

	/**
	 * Shows what was placed, once no notes are left.
	 *
	 * Args:
	 *   panel: Where to draw it.
	 */
	private renderSummary(panel: HTMLElement): void {
		new PlacedSummary(this.host, this.placedPaths).renderPanel(panel);
	}
}

/** Offers a walk right after placing, which is a good first practice. */
class PlacedSummary implements Activity {
	constructor(
		private readonly host: MapHost,
		private readonly paths: readonly string[],
	) {}

	/** Goes back to looking around. */
	handleTap(): void {
		this.host.browse();
	}

	/**
	 * Leaves the map as it is.
	 *
	 * Args:
	 *   scene: The scene.
	 *
	 * Returns:
	 *   The same scene.
	 */
	decorate(scene: Scene): Scene {
		return scene;
	}

	/**
	 * Shows the summary and what to do next.
	 *
	 * Args:
	 *   panel: Where to draw it.
	 */
	renderPanel(panel: HTMLElement): void {
		const { realm } = this.host.store;
		const ids = this.paths.flatMap(
			(path) => findByPath(realm, path)?.id ?? [],
		);
		panel.createEl('h3', { text: `${countNotes(ids.length)} placed` });
		const buttons = panel.createDiv({ cls: 'archipelago-buttons' });
		if (this.host.data.current.comparison) {
			const next = (): void => this.host.openComparison();
			addButton(buttons, 'Back to the comparison', next, true);
		} else if (ids.length) {
			const walk = (): void => startWalk(this.host, 'here', ids);
			addButton(buttons, 'Walk these now', walk, true);
		}
		addButton(buttons, 'Done', () => this.host.browse());
	}
}
