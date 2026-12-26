/** Goes through a list of notes one at a time inside a window. */

import type { App, Component } from 'obsidian';
import type { Rating } from '../../core/walk';
import { addButton } from '../activity';
import { RecallPanel, renderNote } from '../recall';

/** One note to show. */
export interface RunItem {
	path: string;
	prompt: string;
}

/** How to go through the notes. */
export interface RunOptions {
	items: readonly RunItem[];
	/** How many notes came before these, if this is being resumed. */
	alreadyDone: number;
	/** True to show each note right away, instead of asking first. */
	isReading: boolean;
	mustRate: boolean;
	onAnswer(path: string, rating: Rating | null): Promise<void>;
	onFinish(): Promise<void>;
}

/** Shows each note, and reports the answers. */
export class NoteRun {
	private index = 0;

	constructor(
		private readonly app: App,
		private readonly component: Component,
		private readonly parent: HTMLElement,
		private readonly options: RunOptions,
	) {
		this.show();
	}

	/** Shows the current note, or finishes after the last one. */
	private show(): void {
		this.parent.empty();
		const { items, alreadyDone, isReading } = this.options;
		const item = items[this.index];
		if (!item) {
			void this.options.onFinish();
			return;
		}
		const position = alreadyDone + this.index + 1;
		const total = alreadyDone + items.length;
		this.parent.createEl('p', {
			text: `${position} of ${total}`,
			cls: 'archipelago-muted',
		});
		if (isReading) this.showNote(item);
		else this.ask(item);
	}

	/**
	 * Shows a note to read.
	 *
	 * Args:
	 *   item: The note.
	 */
	private showNote(item: RunItem): void {
		const buttons = this.parent.createDiv({ cls: 'archipelago-buttons' });
		buttons.createSpan({ text: item.prompt });
		const next = addButton(
			buttons,
			'Next',
			() => void this.answer(item, null),
			true,
		);
		next.dataset.key = ' ';
		next.focus({ preventScroll: true });
		const content = this.parent.createDiv();
		void renderNote(this.app, this.component, content, item.path);
	}

	/**
	 * Asks you to recall a note.
	 *
	 * Args:
	 *   item: The note.
	 */
	private ask(item: RunItem): void {
		new RecallPanel(this.app, this.component, this.parent.createDiv(), {
			prompt: item.prompt,
			path: item.path,
			mustRate: this.options.mustRate,
			onAnswer: (rating) => void this.answer(item, rating),
		});
	}

	/**
	 * Reports an answer, then moves on.
	 *
	 * Args:
	 *   item: The note.
	 *   rating: The rating, or null if there isn't one.
	 */
	private async answer(item: RunItem, rating: Rating | null): Promise<void> {
		this.index++;
		await this.options.onAnswer(item.path, rating);
		this.show();
	}
}
