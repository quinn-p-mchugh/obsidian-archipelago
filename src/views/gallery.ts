/** A window for choosing a landmark from every pack. */

import { type App, Modal } from 'obsidian';
import type { ArtLibrary } from '../art/library';
import { type Pack, packOf, type Picture } from '../core/landmarks';
import { addCredit } from './credits';

/** How long to press on a touch screen to see a large picture. */
const PRESS_MS = 350;

/** A pack's part of the grid. */
interface Section {
	pack: Pack;
	element: HTMLElement;
	tiles: { picture: Picture; button: HTMLButtonElement }[];
}

/** Shows every landmark in a grid, with a large picture of one beside it. */
export class Gallery extends Modal {
	private sections: Section[] = [];
	private preview!: HTMLElement;
	private empty!: HTMLElement;

	constructor(
		app: App,
		private readonly library: ArtLibrary,
		private readonly current: string,
		private readonly onChoose: (landmark: string) => void,
	) {
		super(app);
		this.setTitle('Choose a landmark');
		this.modalEl.addClass('archipelago-gallery-window');
	}

	/** Looks for new pictures, then builds the grid. */
	onOpen(): void {
		void this.library.scan().then(() => this.build());
	}

	/** Builds the window. */
	private build(): void {
		const { contentEl, library } = this;
		contentEl.empty();
		contentEl.addClass('archipelago-gallery');
		const tools = contentEl.createDiv({ cls: 'archipelago-gallery-tools' });
		this.addSearch(tools);
		this.addJump(tools);
		const body = contentEl.createDiv({ cls: 'archipelago-gallery-body' });
		const grid = body.createDiv({ cls: 'archipelago-gallery-grid' });
		this.preview = body.createDiv({ cls: 'archipelago-gallery-preview' });
		this.empty = grid.createEl('p', { text: 'No landmarks match.' });
		this.empty.hidden = true;
		this.sections = library.packs.map((pack) => this.addSection(grid, pack));
		grid.addEventListener('keydown', (event) => this.moveFocus(event));
		this.showCurrent();
	}

	/** Starts at the landmark in use. */
	private showCurrent(): void {
		const tiles = this.sections.flatMap((section) => section.tiles);
		const tile = tiles.find(({ picture }) => picture.id === this.current);
		const pack = packOf(this.library.packs, this.current);
		if (!tile || !pack) return;
		tile.button.scrollIntoView({ block: 'center' });
		tile.button.focus({ preventScroll: true });
		this.show(tile.picture, pack);
	}

	/**
	 * Adds the search box.
	 *
	 * Args:
	 *   parent: Where to add it.
	 */
	private addSearch(parent: HTMLElement): void {
		const input = parent.createEl('input', {
			type: 'search',
			attr: {
				placeholder: 'Search landmarks',
				'aria-label': 'Search landmarks',
			},
		});
		input.addEventListener('input', () => this.filter(input.value));
	}

	/**
	 * Adds the menu that skips to a pack.
	 *
	 * Args:
	 *   parent: Where to add it.
	 */
	private addJump(parent: HTMLElement): void {
		const select = parent.createEl('select', {
			attr: { 'aria-label': 'Jump to pack' },
		});
		select.createEl('option', { text: 'Jump to pack', value: '' });
		for (const { id, name } of this.library.packs) {
			select.createEl('option', { text: name, value: id });
		}
		select.addEventListener('change', () => {
			const section = this.sections.find(
				({ pack }) => pack.id === select.value,
			);
			section?.element.scrollIntoView({ block: 'start' });
			select.value = '';
		});
	}

	/**
	 * Adds a pack's heading and pictures.
	 *
	 * Args:
	 *   parent: Where to add them.
	 *   pack: The pack.
	 *
	 * Returns:
	 *   The section.
	 */
	private addSection(parent: HTMLElement, pack: Pack): Section {
		const element = parent.createEl('section');
		const heading = element.createDiv({ cls: 'archipelago-gallery-heading' });
		heading.createEl('h3', { text: pack.name });
		const list = element.createDiv({ cls: 'archipelago-gallery-pictures' });
		const tiles = pack.pictures.map((picture) => ({
			picture,
			button: this.addPicture(list, picture, pack),
		}));
		return { pack, element, tiles };
	}

	/**
	 * Adds one picture.
	 *
	 * Args:
	 *   parent: Where to add it.
	 *   picture: The picture.
	 *   pack: Its pack.
	 *
	 * Returns:
	 *   Its button.
	 */
	private addPicture(
		parent: HTMLElement,
		picture: Picture,
		pack: Pack,
	): HTMLButtonElement {
		const button = parent.createEl('button', {
			attr: {
				'aria-label': picture.name,
				'aria-current': String(picture.id === this.current),
			},
		});
		button.createEl('img', {
			attr: { src: picture.source, alt: '', loading: 'lazy' },
		});
		const show = (): void => this.show(picture, pack);
		button.addEventListener('focus', show);
		button.addEventListener('pointerenter', (event) => {
			if (event.pointerType === 'mouse') show();
		});
		const isLongPress = watchLongPress(button, show);
		button.addEventListener('click', () => {
			if (isLongPress()) return;
			this.close();
			this.onChoose(picture.id);
		});
		return button;
	}

	/**
	 * Shows a large picture, its name, and who made it.
	 *
	 * Args:
	 *   picture: The picture.
	 *   pack: Its pack.
	 */
	private show(picture: Picture, pack: Pack): void {
		this.preview.empty();
		const image = this.preview.createEl('img', {
			attr: { src: picture.source, alt: '' },
		});
		image.addEventListener('load', () => {
			// Small pictures are usually pixel art, which blurring would spoil.
			image.toggleClass('is-pixel-art', image.naturalHeight < 128);
		});
		const words = this.preview.createDiv();
		words.createEl('strong', { text: picture.name });
		words.createDiv({ text: pack.name });
		for (const credit of pack.credits) {
			addCredit(words.createDiv({ cls: 'archipelago-muted' }), credit);
		}
	}

	/**
	 * Hides pictures that don't match a search.
	 *
	 * Args:
	 *   text: The words to look for in names, folders, and packs.
	 */
	private filter(text: string): void {
		const words = text.toLowerCase().split(/\s+/);
		let count = 0;
		for (const { pack, element, tiles } of this.sections) {
			let isAnyShown = false;
			for (const { picture, button } of tiles) {
				const label = `${pack.name} ${picture.id}`.toLowerCase();
				const isMatch = words.every((word) => label.includes(word));
				button.hidden = !isMatch;
				isAnyShown ||= isMatch;
				if (isMatch) count++;
			}
			element.hidden = !isAnyShown;
		}
		this.empty.hidden = count > 0;
	}

	/**
	 * Moves between pictures with the arrow keys.
	 *
	 * Args:
	 *   event: The key press.
	 */
	private moveFocus(event: KeyboardEvent): void {
		const buttons = this.sections
			.flatMap(({ tiles }) => tiles.map(({ button }) => button))
			.filter((button) => button.offsetParent);
		const from = buttons.find((button) => button === event.target);
		if (!from || !event.key.startsWith('Arrow')) return;
		event.preventDefault();
		findNeighbor(buttons, from, event.key)?.focus();
	}
}

/**
 * Notices a long press on a touch screen.
 *
 * Args:
 *   button: The button to watch.
 *   onPress: Called once the press is long enough.
 *
 * Returns:
 *   A function that says whether the last press was a long one.
 */
function watchLongPress(
	button: HTMLElement,
	onPress: () => void,
): () => boolean {
	let timer = 0;
	let isLong = false;
	const stop = (): void => window.clearTimeout(timer);
	button.addEventListener('pointerdown', (event) => {
		isLong = false;
		if (event.pointerType === 'mouse') return;
		timer = window.setTimeout(() => {
			isLong = true;
			onPress();
		}, PRESS_MS);
	});
	for (const name of ['pointerup', 'pointercancel', 'pointerleave']) {
		button.addEventListener(name, stop);
	}
	button.addEventListener('contextmenu', (event) => event.preventDefault());
	return () => isLong;
}

/**
 * Finds the picture beside, above, or below another.
 *
 * Args:
 *   buttons: The pictures that are showing, in order.
 *   from: The picture to start at.
 *   key: The arrow key's name.
 *
 * Returns:
 *   The picture, or undefined at the edge.
 */
function findNeighbor(
	buttons: readonly HTMLElement[],
	from: HTMLElement,
	key: string,
): HTMLElement | undefined {
	const index = buttons.indexOf(from);
	if (key === 'ArrowLeft') return buttons[index - 1];
	if (key === 'ArrowRight') return buttons[index + 1];
	const start = from.getBoundingClientRect();
	const isDown = key === 'ArrowDown';
	const rest = isDown
		? buttons.slice(index + 1)
		: buttons.slice(0, index).reverse();
	const places = rest.map((button) => ({
		button,
		box: button.getBoundingClientRect(),
	}));
	const row = places.find(({ box }) =>
		isDown ? box.top > start.top + 1 : box.top < start.top - 1,
	)?.box.top;
	return places
		.filter(({ box }) => row !== undefined && Math.abs(box.top - row) < 2)
		.sort(
			(a, b) =>
				Math.abs(a.box.left - start.left) -
				Math.abs(b.box.left - start.left),
		)[0]?.button;
}
