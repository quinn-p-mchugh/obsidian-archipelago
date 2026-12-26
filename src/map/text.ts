/** Text and colors on the map. */

import type { Point } from './projection';

/** Colors and font, taken from the stylesheet. */
export interface Theme {
	sea: string;
	shallows: string;
	outline: string;
	accent: string;
	titleFill: string;
	titleText: string;
	nameFill: string;
	nameText: string;
	font: string;
}

/**
 * Reads the map's colors from CSS, so themes can change them.
 *
 * Args:
 *   element: An element inside the map view.
 *
 * Returns:
 *   The current colors and font.
 */
export function readTheme(element: HTMLElement): Theme {
	const style = getComputedStyle(element);
	const read = (name: string): string =>
		style.getPropertyValue(`--archipelago-${name}`).trim();
	return {
		sea: read('sea'),
		shallows: read('shallows'),
		outline: read('outline'),
		accent: read('accent'),
		titleFill: read('title-fill'),
		titleText: read('title-text'),
		nameFill: read('name-fill'),
		nameText: read('name-text'),
		font: style.fontFamily || 'sans-serif',
	};
}

/**
 * Shortens text until it fits, ending with an ellipsis.
 *
 * Args:
 *   context: The canvas, with its font already set.
 *   text: The text.
 *   room: The widest it may be.
 *
 * Returns:
 *   The text, or a shorter version.
 */
function shorten(
	context: CanvasRenderingContext2D,
	text: string,
	room: number,
): string {
	if (context.measureText(text).width <= room) return text;
	const letters = [...text];
	while (letters.length > 1) {
		letters.pop();
		const shorter = `${letters.join('').trimEnd()}…`;
		if (context.measureText(shorter).width <= room) return shorter;
	}
	return '…';
}

/**
 * Breaks text into lines that fit.
 *
 * Args:
 *   context: The canvas, with its font already set.
 *   text: The text.
 *   room: The widest a line may be.
 *   maxLines: The most lines to use.
 *
 * Returns:
 *   The lines. The last one ends with an ellipsis if some text is left out.
 */
export function fitText(
	context: CanvasRenderingContext2D,
	text: string,
	room: number,
	maxLines = 2,
): string[] {
	const lines: string[] = [];
	let words = text.split(/\s+/).filter(Boolean);
	while (words.length && lines.length < maxLines - 1) {
		let count = 1;
		while (
			count < words.length &&
			context.measureText(words.slice(0, count + 1).join(' ')).width <=
				room
		) {
			count++;
		}
		lines.push(shorten(context, words.slice(0, count).join(' '), room));
		words = words.slice(count);
	}
	if (words.length) lines.push(shorten(context, words.join(' '), room));
	return lines;
}

/**
 * Draws centered text on a rounded background.
 *
 * Args:
 *   context: The canvas, with its font already set.
 *   lines: The lines of text.
 *   center: The middle of the background.
 *   lineHeight: The height of one line.
 *   colors: The background and text colors.
 *
 * Returns:
 *   The width of the background.
 */
export function drawPill(
	context: CanvasRenderingContext2D,
	lines: string[],
	center: Point,
	lineHeight: number,
	colors: { fill: string; text: string },
): number {
	const widest = Math.max(
		0,
		...lines.map((line) => context.measureText(line).width),
	);
	const width = widest + 14;
	const height = lines.length * lineHeight + 6;
	const top = center.y - height / 2;
	context.beginPath();
	context.roundRect(center.x - width / 2, top, width, height, 7);
	context.fillStyle = colors.fill;
	context.fill();
	context.fillStyle = colors.text;
	context.textAlign = 'center';
	context.textBaseline = 'middle';
	lines.forEach((line, index) => {
		const y = top + 3 + lineHeight * (index + 0.5);
		context.fillText(line, center.x, y + 0.5);
	});
	return width;
}
