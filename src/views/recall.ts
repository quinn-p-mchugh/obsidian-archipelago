/**
 * Asks you to recall a note, then shows it. Walks and the list use the same
 * steps, so the comparison is fair.
 */

import { type App, type Component, MarkdownRenderer } from 'obsidian';
import { type Rating, RATINGS } from '../core/walk';
import { readBody, titleOf } from '../vault/notes';
import { addButton } from './activity';

/** One question. */
export interface Question {
	prompt: string;
	path: string;
	/** Your "why here" line, if there is one. */
	hint?: string | undefined;
	/** True if there must be a rating before moving on. */
	mustRate?: boolean;
	onAnswer: (rating: Rating | null) => void;
}

/**
 * Shows a note's title and content.
 *
 * Args:
 *   app: The Obsidian app.
 *   component: Cleans up embedded content later.
 *   parent: Where to add it.
 *   path: The note's path.
 */
export async function renderNote(
	app: App,
	component: Component,
	parent: HTMLElement,
	path: string,
): Promise<void> {
	parent.createEl('h3', { text: titleOf(path) });
	const body = parent.createDiv({ cls: 'archipelago-note' });
	const text = await readBody(app, path);
	if (text === null) body.setText("This note can't be found.");
	else if (!text) body.setText('This note is empty.');
	else await MarkdownRenderer.render(app, text, body, path, component);
}

/** Shows one question at a time in a panel. */
export class RecallPanel {
	private isRevealed = false;

	constructor(
		private readonly app: App,
		private readonly component: Component,
		private readonly parent: HTMLElement,
		private readonly question: Question,
	) {
		this.showPrompt();
	}

	/** Shows the prompt, with the answer still hidden. */
	private showPrompt(): void {
		const { prompt, hint } = this.question;
		this.parent.createEl('h3', { text: prompt });
		const hintBox = this.parent.createDiv({ cls: 'archipelago-hint' });
		const buttons = this.parent.createDiv({ cls: 'archipelago-buttons' });
		if (hint) {
			const button = addButton(buttons, 'Hint', () => {
				hintBox.setText(hint);
				button.remove();
			});
			button.dataset.key = 'h';
		}
		const reveal = addButton(buttons, 'Reveal', () => this.reveal(), true);
		reveal.dataset.key = ' ';
		reveal.focus({ preventScroll: true });
	}

	/** Shows the note and the ratings. */
	private reveal(): void {
		if (this.isRevealed) return;
		this.isRevealed = true;
		const { path, mustRate, onAnswer } = this.question;
		this.parent.empty();
		const buttons = this.parent.createDiv({ cls: 'archipelago-buttons' });
		buttons.createSpan({ text: 'How well did you recall it?' });
		RATINGS.forEach(({ id, label }, index) => {
			const button = addButton(buttons, label, () => onAnswer(id));
			button.dataset.key = String(index + 1);
		});
		if (!mustRate) {
			const next = addButton(buttons, 'Next', () => onAnswer(null));
			next.dataset.key = ' ';
			next.focus({ preventScroll: true });
		}
		const content = this.parent.createDiv();
		void renderNote(this.app, this.component, content, path);
	}
}

/**
 * Presses the button that belongs to a key: Space, H, 1, 2, or 3.
 *
 * Args:
 *   parent: The element that holds the buttons.
 *   event: The key press.
 *
 * Returns:
 *   True if a button was pressed.
 */
export function pressKey(parent: HTMLElement, event: KeyboardEvent): boolean {
	const target = event.target as HTMLElement | null;
	const isTyping = target?.matches('input, textarea') ?? false;
	const isOnButton = target?.matches('button') ?? false;
	const key = event.key.toLowerCase();
	// A focused button already responds to Space.
	if (isTyping || event.repeat || (key === ' ' && isOnButton)) return false;
	const buttons = parent.querySelectorAll<HTMLElement>('button[data-key]');
	const button = Array.from(buttons).find(({ dataset }) => dataset.key === key);
	button?.click();
	return button !== undefined;
}
