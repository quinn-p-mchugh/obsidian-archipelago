/** What the map view needs from each thing you can do on it. */

import type { App, Component } from 'obsidian';
import type { ArtLibrary } from '../art/library';
import type { Hit, Scene } from '../map/scene';
import type { MapCanvas } from '../map/mapCanvas';
import type { DataStore } from '../vault/pluginData';
import type { RealmStore } from '../vault/realmStore';

/** What an activity can use. */
export interface MapHost {
	readonly app: App;
	readonly component: Component;
	readonly store: RealmStore;
	readonly data: DataStore;
	readonly library: ArtLibrary;
	readonly map: MapCanvas;
	/** Draws the map and panel again. */
	refresh(): void;
	/** Switches to another activity. */
	start(activity: Activity): void;
	/** Goes back to looking around. */
	browse(): void;
	/** Opens the comparison window. */
	openComparison(): void;
	/** Opens a note beside or over the map. */
	openNote(path: string): Promise<void>;
}

/** Looking around, placing notes, or walking. */
export interface Activity {
	/** Draws the panel beside or below the map. An empty panel is hidden. */
	renderPanel(panel: HTMLElement): void;
	/** Responds to a tap on the map. */
	handleTap(hit: Hit): void;
	/** Adjusts what the map shows. */
	decorate(scene: Scene): Scene;
	/** Responds to a key, and says if it did. */
	handleKey?(event: KeyboardEvent): boolean;
}

/**
 * Adds a button.
 *
 * Args:
 *   parent: Where to add it.
 *   text: The button's label.
 *   onClick: What it does.
 *   isMain: True for the most likely choice.
 *
 * Returns:
 *   The button.
 */
export function addButton(
	parent: HTMLElement,
	text: string,
	onClick: () => void,
	isMain = false,
): HTMLButtonElement {
	const button = parent.createEl('button', {
		text,
		cls: isMain ? 'mod-cta' : '',
	});
	button.addEventListener('click', onClick);
	return button;
}

/**
 * Adds a text box with a visible label. It saves when you leave it or press
 * Enter.
 *
 * Args:
 *   parent: Where to add it.
 *   label: The label.
 *   value: The starting text.
 *   onSave: Called with the new text.
 *
 * Returns:
 *   The text box.
 */
export function addTextBox(
	parent: HTMLElement,
	label: string,
	value: string,
	onSave: (value: string) => void,
): HTMLInputElement {
	const wrapper = parent.createEl('label', { cls: 'archipelago-field' });
	wrapper.createSpan({ text: label });
	const input = wrapper.createEl('input', { type: 'text', value });
	input.addEventListener('change', () => onSave(input.value));
	input.addEventListener('keydown', (event) => {
		event.stopPropagation();
		if (event.key === 'Enter') input.blur();
	});
	return input;
}

/**
 * Counts notes in words.
 *
 * Args:
 *   count: How many.
 *
 * Returns:
 *   Text such as "1 note" or "12 notes".
 */
export function countNotes(count: number): string {
	return `${count} ${count === 1 ? 'note' : 'notes'}`;
}
