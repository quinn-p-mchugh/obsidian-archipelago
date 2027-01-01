/** A button that shows a landmark and opens the gallery to change it. */

import { describeLandmark, packOf } from '../core/landmarks';
import type { MapHost } from './activity';
import { Gallery } from './gallery';

/**
 * Adds the button.
 *
 * Args:
 *   parent: Where to add it.
 *   host: The map view.
 *   landmark: The current landmark.
 *   onChange: Called with the new landmark.
 */
export function addLandmarkButton(
	parent: HTMLElement,
	{ app, library }: MapHost,
	landmark: string,
	onChange: (landmark: string) => void,
): void {
	const pack = packOf(library.packs, landmark);
	const picture = pack?.pictures.find(({ id }) => id === landmark);
	const button = parent.createEl('button', { cls: 'archipelago-picker' });
	if (picture) {
		button.createEl('img', { attr: { src: picture.source, alt: '' } });
	}
	const words = button.createDiv();
	const name = describeLandmark(landmark);
	words.createDiv({ text: picture ? name : `Missing picture: ${name}` });
	words.createDiv({
		text: 'Choose a different landmark',
		cls: 'archipelago-muted',
	});
	button.addEventListener('click', () => {
		new Gallery(app, library, landmark, onChange).open();
	});
}
