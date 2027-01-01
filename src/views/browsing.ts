/** Looking around the map: selecting, opening, and changing things. */

import {
	removeNote,
	renameIsland,
	updateNote,
} from '../core/edits';
import { islandLabel } from '../core/labels';
import { describeLandmark } from '../core/landmarks';
import { type NoteLine, notesOn } from '../core/realm';
import type { Hit, Scene } from '../map/scene';
import { findNote, readExcerpt, titleOf } from '../vault/notes';
import {
	type Activity,
	addButton,
	addTextBox,
	countNotes,
	type MapHost,
} from './activity';
import { addLandmarkButton } from './landmarkButton';
import { WalkSetup } from './walkSetup';

const EXCERPT_LENGTH = 180;

/** What you do when you aren't placing or walking. */
export class Browsing implements Activity {
	private noteId: string | null = null;
	private islandId: string | null = null;
	private isEditing = false;

	constructor(private readonly host: MapHost) {}

	/**
	 * Selects what was tapped, or clears the selection.
	 *
	 * Args:
	 *   hit: What is there.
	 */
	handleTap(hit: Hit): void {
		if (hit.noteId !== this.noteId) this.isEditing = false;
		this.noteId = hit.noteId;
		this.islandId = hit.islandId;
		this.host.refresh();
	}

	/**
	 * Marks the selection on the map.
	 *
	 * Args:
	 *   scene: The scene to adjust.
	 *
	 * Returns:
	 *   The adjusted scene.
	 */
	decorate(scene: Scene): Scene {
		return {
			...scene,
			selectedNoteId: this.noteId,
			selectedIslandId: this.islandId,
		};
	}

	/**
	 * Clears the selection with Escape.
	 *
	 * Args:
	 *   event: The key press.
	 *
	 * Returns:
	 *   True if it did something.
	 */
	handleKey(event: KeyboardEvent): boolean {
		if (event.key !== 'Escape' || !(this.noteId ?? this.islandId)) {
			return false;
		}
		this.clear();
		return true;
	}

	/** Selects nothing. */
	private clear(): void {
		this.noteId = null;
		this.islandId = null;
		this.host.refresh();
	}

	/**
	 * Shows a card about the selection.
	 *
	 * Args:
	 *   panel: Where to draw it.
	 */
	renderPanel(panel: HTMLElement): void {
		const { realm } = this.host.store;
		const note = this.noteId ? realm.notes.get(this.noteId) : undefined;
		if (note) this.renderNoteCard(panel, note);
		else if (this.islandId && realm.islands.has(this.islandId)) {
			this.renderIslandCard(panel, this.islandId);
		}
	}

	/**
	 * Shows a card about a note.
	 *
	 * Args:
	 *   panel: Where to draw it.
	 *   note: The note.
	 */
	private renderNoteCard(panel: HTMLElement, note: NoteLine): void {
		const isFound = findNote(this.host.app, note.note) !== null;
		const title = titleOf(note.note);
		panel.createEl('h3', { text: isFound ? title : `Missing: ${title}` });
		const excerpt = panel.createEl('p', { cls: 'archipelago-muted' });
		if (isFound) {
			void readExcerpt(this.host.app, note.note, EXCERPT_LENGTH).then(
				(text) => excerpt.setText(text),
			);
		} else {
			excerpt.setText(
				`This note can't be found at ${note.note}. Its place is kept in case it comes back.`,
			);
		}
		if (note.why) {
			panel.createEl('p', { text: `Why here: ${note.why}` });
		}
		if (this.isEditing) this.renderEditor(panel, note);
		this.renderNoteButtons(panel, note, isFound);
	}

	/**
	 * Adds the buttons to a note's card.
	 *
	 * Args:
	 *   panel: Where to add them.
	 *   note: The note.
	 *   isFound: Whether its file exists.
	 */
	private renderNoteButtons(
		panel: HTMLElement,
		note: NoteLine,
		isFound: boolean,
	): void {
		const buttons = panel.createDiv({ cls: 'archipelago-buttons' });
		if (isFound) {
			const open = (): void => void this.host.openNote(note.note);
			addButton(buttons, 'Open note', open, true);
		}
		const label = this.isEditing ? 'Done' : 'Change landmark';
		addButton(buttons, label, () => {
			this.isEditing = !this.isEditing;
			this.host.refresh();
		});
		addButton(buttons, 'Remove from map', () => {
			const { store } = this.host;
			store.edit(removeNote(store.realm, note.id));
			this.clear();
		});
		addButton(buttons, 'Close', () => this.clear());
	}

	/**
	 * Adds controls for a note's landmark and "why here" line.
	 *
	 * Args:
	 *   panel: Where to add them.
	 *   note: The note.
	 */
	private renderEditor(panel: HTMLElement, note: NoteLine): void {
		const { store } = this.host;
		addLandmarkButton(panel, this.host, note.landmark, (landmark) => {
			store.edit(updateNote(store.realm, note.id, { landmark }));
		});
		const place = describeLandmark(note.landmark).toLowerCase();
		const label = `Why does this note belong here? (${place})`;
		addTextBox(panel, label, note.why ?? '', (value) => {
			const why = value.trim() || undefined;
			store.edit(updateNote(store.realm, note.id, { why }));
		});
	}

	/**
	 * Shows a card about an island.
	 *
	 * Args:
	 *   panel: Where to draw it.
	 *   islandId: The island.
	 */
	private renderIslandCard(panel: HTMLElement, islandId: string): void {
		const { store } = this.host;
		const count = notesOn(store.realm, islandId).length;
		panel.createEl('h3', { text: islandLabel(store.realm, islandId) });
		panel.createEl('p', {
			text: `${countNotes(count)}. To move the island, drag its name. On a phone, hold the name first.`,
			cls: 'archipelago-muted',
		});
		const name = store.realm.islands.get(islandId)?.name ?? '';
		addTextBox(panel, 'Island name', name, (value) => {
			store.edit(renameIsland(store.realm, islandId, value));
		});
		const buttons = panel.createDiv({ cls: 'archipelago-buttons' });
		addButton(buttons, 'Walk this island', () => {
			this.host.start(new WalkSetup(this.host, islandId));
		});
		addButton(buttons, 'Close', () => this.clear());
	}
}
