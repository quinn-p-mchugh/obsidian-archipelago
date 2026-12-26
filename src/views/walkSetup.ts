/** Choosing what to walk. */

import { currentStep } from '../core/comparison';
import { islandLabel } from '../core/labels';
import { type NoteLine, notesOn } from '../core/realm';
import type { WalkMode } from '../core/walk';
import type { Hit, Scene } from '../map/scene';
import { findNote } from '../vault/notes';
import { type Activity, addButton, countNotes, type MapHost } from './activity';
import { startWalk } from './walking';

const EVERYTHING = '';

/** A short form before a walk starts. */
export class WalkSetup implements Activity {
	constructor(
		private readonly host: MapHost,
		private islandId: string = EVERYTHING,
	) {}

	/** The notes that would be walked. Missing notes are left out. */
	private get notes(): NoteLine[] {
		const { realm } = this.host.store;
		const chosen = this.islandId
			? notesOn(realm, this.islandId)
			: [...realm.notes.values()];
		return chosen.filter(({ note }) => findNote(this.host.app, note));
	}

	/**
	 * Chooses the island that was tapped.
	 *
	 * Args:
	 *   hit: What is there.
	 */
	handleTap(hit: Hit): void {
		const { realm } = this.host.store;
		const note = hit.noteId ? realm.notes.get(hit.noteId) : undefined;
		this.islandId = hit.islandId ?? note?.on ?? EVERYTHING;
		this.host.refresh();
	}

	/**
	 * Marks the chosen island.
	 *
	 * Args:
	 *   scene: The scene to adjust.
	 *
	 * Returns:
	 *   The adjusted scene.
	 */
	decorate(scene: Scene): Scene {
		return { ...scene, selectedIslandId: this.islandId || null };
	}

	/**
	 * Shows the choices.
	 *
	 * Args:
	 *   panel: Where to draw them.
	 */
	renderPanel(panel: HTMLElement): void {
		panel.createEl('h3', { text: 'Walk' });
		panel.createEl('p', {
			text: 'Go from landmark to landmark with the titles hidden, and try to remember each note before you see it.',
		});
		this.warnDuringComparison(panel);
		this.renderIslands(panel);
		const { notes } = this;
		panel.createEl('p', { text: countNotes(notes.length) });
		const buttons = panel.createDiv({ cls: 'archipelago-buttons' });
		const start = (mode: WalkMode): void =>
			startWalk(
				this.host,
				mode,
				notes.map(({ id }) => id),
			);
		const here = addButton(
			buttons,
			"What's here? Recall each note",
			() => start('here'),
			true,
		);
		const where = addButton(
			buttons,
			'Where is it? Find each note',
			() => start('where'),
		);
		here.disabled = notes.length === 0;
		where.disabled = notes.length === 0;
		addButton(buttons, 'Back', () => this.host.browse());
	}

	/**
	 * Adds the list of islands.
	 *
	 * Args:
	 *   panel: Where to add it.
	 */
	private renderIslands(panel: HTMLElement): void {
		const { realm } = this.host.store;
		const label = panel.createEl('label', { cls: 'archipelago-field' });
		label.createSpan({ text: 'Which notes?' });
		const select = label.createEl('select', { cls: 'dropdown' });
		select.createEl('option', { text: 'Everything', value: EVERYTHING });
		for (const id of realm.islands.keys()) {
			select.createEl('option', {
				text: islandLabel(realm, id),
				value: id,
			});
		}
		select.value = this.islandId;
		select.addEventListener('change', () => {
			this.islandId = select.value;
			this.host.refresh();
		});
	}

	/**
	 * Says that extra practice would tilt a comparison in the map's favor.
	 *
	 * Args:
	 *   panel: Where to add the message.
	 */
	private warnDuringComparison(panel: HTMLElement): void {
		const { comparison } = this.host.data.current;
		if (!comparison || !currentStep(comparison)) return;
		panel.createEl('p', {
			text: 'You have a comparison in progress. Extra walks give the map notes more practice, so the result would no longer be fair.',
			cls: 'archipelago-warning',
		});
	}
}
