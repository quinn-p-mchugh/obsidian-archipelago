/** The test at the end of the comparison, and its result. */

import {
	type Comparison,
	explainResult,
	matchWritten,
	type Score,
	scoreRecalled,
	scoreRemembered,
	SIDE_SIZE,
} from '../../core/comparison';
import { titleOf } from '../../vault/notes';
import { addButton } from '../activity';

/**
 * Asks you to write down every note you remember.
 *
 * Args:
 *   parent: Where to draw it.
 *   written: What was written so far.
 *   onChange: Saves the text as you type, so nothing is lost.
 *   onDone: Called with the final text.
 */
export function renderWriting(
	parent: HTMLElement,
	written: string,
	onChange: (written: string) => Promise<void>,
	onDone: (written: string) => void,
): void {
	parent.empty();
	parent.createEl('p', {
		text: 'Write down every note you remember, one on each line. The exact title doesn\'t matter. Include notes from the map and the list, and don\'t look at either.',
	});
	const box = parent.createEl('textarea', {
		cls: 'archipelago-writing',
		attr: { 'aria-label': 'Notes you remember, one on each line', rows: 14 },
	});
	box.value = written;
	box.addEventListener('input', () => void onChange(box.value));
	box.focus();
	const buttons = parent.createDiv({ cls: 'archipelago-buttons' });
	addButton(buttons, "I can't remember any more", () => onDone(box.value), true);
}

/**
 * Asks you to tick the notes you wrote down. Exact matches start ticked.
 *
 * Args:
 *   parent: Where to draw it.
 *   comparison: The comparison.
 *   onDone: Called with the paths you ticked.
 */
export function renderCheck(
	parent: HTMLElement,
	comparison: Comparison,
	onDone: (remembered: string[]) => void,
): void {
	parent.empty();
	parent.createEl('p', {
		text: 'Tick each note you wrote down, even if you worded it differently. Don\'t tick one you only recognize now.',
	});
	parent.createEl('pre', { text: comparison.written || '(Nothing written)' });
	const titles = new Map(
		comparison.testOrder.map((path) => [path, titleOf(path)]),
	);
	const ticked = new Set(matchWritten(comparison.written, titles));
	const list = parent.createDiv({ cls: 'archipelago-checklist' });
	for (const [path, title] of titles) {
		const label = list.createEl('label');
		const box = label.createEl('input', { type: 'checkbox' });
		box.checked = ticked.has(path);
		label.createSpan({ text: title });
		box.addEventListener('change', () => {
			if (box.checked) ticked.add(path);
			else ticked.delete(path);
		});
	}
	const buttons = parent.createDiv({ cls: 'archipelago-buttons' });
	addButton(buttons, 'Save', () => onDone([...ticked]), true);
}

/**
 * Shows the result and what it means.
 *
 * Args:
 *   parent: Where to draw it.
 *   comparison: The finished comparison.
 */
export function renderResult(
	parent: HTMLElement,
	comparison: Comparison,
): void {
	const remembered = scoreRemembered(comparison);
	const table = parent.createEl('table');
	const head = table.createEl('thead').createEl('tr');
	for (const text of ['', 'Map', 'List']) head.createEl('th', { text });
	const body = table.createEl('tbody');
	const addRow = (label: string, { map, list }: Score): void => {
		const row = body.createEl('tr');
		row.createEl('th', { text: label });
		row.createEl('td', { text: `${map} of ${SIDE_SIZE}` });
		row.createEl('td', { text: `${list} of ${SIDE_SIZE}` });
	};
	addRow('Remembered without help', remembered);
	addRow('Recalled fully from the title', scoreRecalled(comparison));
	parent.createEl('p', { text: explainResult(remembered) });
	parent.createEl('p', {
		text: 'The first row decides the result. This is a check by one person, not proof.',
		cls: 'archipelago-muted',
	});
}
