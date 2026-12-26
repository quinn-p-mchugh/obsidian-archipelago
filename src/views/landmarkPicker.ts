/** Buttons for choosing a landmark's structure and color. */

import { PICTURES } from '../art/pictures';
import {
	changeColor,
	changeStructure,
	describeLandmark,
	structureOf,
} from '../core/landmarks';

/**
 * Adds a picture of a landmark, with buttons to change it.
 *
 * Args:
 *   parent: Where to add it.
 *   landmark: The current landmark.
 *   onChange: Called with the new landmark.
 */
export function addLandmarkPicker(
	parent: HTMLElement,
	landmark: string,
	onChange: (landmark: string) => void,
): void {
	const picker = parent.createDiv({ cls: 'archipelago-picker' });
	const addArrow = (text: string, label: string, step: number): void => {
		const button = picker.createEl('button', {
			text,
			attr: { 'aria-label': label },
		});
		button.addEventListener('click', () =>
			onChange(changeStructure(landmark, step)),
		);
	};
	addArrow('‹', 'Previous landmark', -1);
	const middle = picker.createDiv({ cls: 'archipelago-picker-middle' });
	middle.createEl('img', {
		attr: { src: PICTURES[landmark] ?? '', alt: '' },
	});
	middle.createDiv({ text: describeLandmark(landmark) });
	addArrow('›', 'Next landmark', 1);
	if (!structureOf(landmark)?.hasColors) return;
	const color = picker.createEl('button', { text: 'Change color' });
	color.addEventListener('click', () => onChange(changeColor(landmark)));
}
