/** The tab that holds the map, its toolbar, and its panel. */

import { ItemView, Notice, Scope, setIcon, type WorkspaceLeaf } from 'obsidian';
import { ImageSet } from '../art/images';
import { moveIsland, moveNote } from '../core/edits';
import { islandLabel, placementLabel } from '../core/labels';
import { checkPlacement, countConflicts, type Realm } from '../core/realm';
import { MapCanvas } from '../map/mapCanvas';
import type { Scene } from '../map/scene';
import type ArchipelagoPlugin from '../main';
import { findNote, titleOf } from '../vault/notes';
import type { RealmStatus } from '../vault/realmStore';
import { type Activity, addButton, type MapHost } from './activity';
import { Browsing } from './browsing';
import { ComparisonModal } from './comparison/comparisonModal';
import { FolderPicker } from './folderPicker';
import { listHarbor, Placing } from './placing';
import { WalkSetup } from './walkSetup';

export const MAP_VIEW = 'archipelago-map';

const MESSAGES: Readonly<Record<Exclude<RealmStatus, 'ready'>, string>> = {
	none: "Turn your notes into places. Choose a folder to start. Your notes won't be changed.",
	missing:
		"Your map's file can't be found. If your vault is still syncing, wait for it to finish. Otherwise, choose a folder to start a new map.",
	unreadable:
		"Your map's file can't be read, so it hasn't been changed. Fix or restore the file, or choose a folder to start a new map.",
};

/** Shows the realm and switches between activities. */
export class MapView extends ItemView implements MapHost {
	map!: MapCanvas;
	readonly component = this;
	private activity: Activity = new Browsing(this);
	private toolbar!: HTMLElement;
	private mapBox!: HTMLElement;
	private panel!: HTMLElement;
	private label!: HTMLElement;
	private welcome!: HTMLElement;
	private hasMap = false;

	constructor(
		leaf: WorkspaceLeaf,
		private readonly plugin: ArchipelagoPlugin,
	) {
		super(leaf);
		this.icon = 'map';
		this.navigation = false;
	}

	/** The saved map. */
	get store(): ArchipelagoPlugin['store'] {
		return this.plugin.store;
	}

	/** The plugin's other data. */
	get data(): ArchipelagoPlugin['data'] {
		return this.plugin.data;
	}

	/**
	 * Names this kind of view for Obsidian.
	 *
	 * Returns:
	 *   The view's ID.
	 */
	getViewType(): string {
		return MAP_VIEW;
	}

	/**
	 * Names the tab.
	 *
	 * Returns:
	 *   The tab's title.
	 */
	getDisplayText(): string {
		return 'Archipelago';
	}

	/** Builds the view. */
	async onOpen(): Promise<void> {
		const root = this.contentEl;
		root.empty();
		root.addClass('archipelago');
		this.toolbar = root.createDiv({ cls: 'archipelago-toolbar' });
		const main = root.createDiv({ cls: 'archipelago-main' });
		this.mapBox = main.createDiv({ cls: 'archipelago-map' });
		this.panel = main.createDiv({ cls: 'archipelago-panel' });
		this.label = this.mapBox.createDiv({
			cls: 'archipelago-label',
			attr: { role: 'status' },
		});
		this.welcome = root.createDiv({ cls: 'archipelago-welcome' });
		this.listenToKeys(root);
		const images = await this.plugin.loadImages();
		this.createMap(images);
		this.register(this.store.subscribe(() => this.refresh()));
		this.registerEvent(
			this.app.workspace.on('css-change', () => this.map.refreshTheme()),
		);
		this.refresh();
		this.map.restoreView(this.data.current.view);
	}

	/** Saves where you were, and cleans up. */
	async onClose(): Promise<void> {
		if (!this.hasMap) return;
		this.hasMap = false;
		const { view } = this.map;
		this.map.destroy();
		await this.data.update({ view });
	}

	/**
	 * Creates the canvas and connects it to edits.
	 *
	 * Args:
	 *   images: The loaded pictures.
	 */
	private createMap(images: ImageSet): void {
		this.map = new MapCanvas(this.mapBox, images, this.buildScene(), {
			onTap: (hit) => this.activity.handleTap(hit),
			onOpen: (noteId) => {
				const note = this.store.realm.notes.get(noteId);
				const isBrowsing = this.activity instanceof Browsing;
				if (note && isBrowsing) void this.openNote(note.note);
			},
			onMoveNote: (noteId, cell) => this.moveNote(noteId, cell),
			onMoveIsland: (islandId, step) => {
				const change = moveIsland(this.store.realm, islandId, step);
				if (!this.store.edit(change)) return;
				const name = islandLabel(this.store.realm, islandId);
				this.offerUndo(`Moved ${name}.`);
			},
			onLabel: (text) => this.label.setText(text),
		});
		this.hasMap = true;
	}

	/**
	 * Moves a dropped note, or says why it can't go there.
	 *
	 * Args:
	 *   noteId: The note.
	 *   cell: Where it was dropped.
	 */
	private moveNote(noteId: string, cell: { q: number; r: number }): void {
		const { store } = this;
		const placement = checkPlacement(store.realm, cell, noteId);
		if (!store.edit(moveNote(store.realm, noteId, cell))) {
			new Notice(`${placementLabel(store.realm, placement)}.`);
			return;
		}
		const note = store.realm.notes.get(noteId);
		if (!note) return;
		this.map.pop(noteId);
		const island = islandLabel(store.realm, note.on);
		this.offerUndo(`Moved ${titleOf(note.note)} to ${island}.`);
	}

	/**
	 * Shows a message with an undo button.
	 *
	 * Args:
	 *   message: What just happened.
	 */
	private offerUndo(message: string): void {
		const content = createFragment();
		content.createSpan({ text: `${message} ` });
		addButton(content.createDiv(), 'Undo', () => this.undo());
		new Notice(content, 6000);
	}

	/** Takes back the last edit. */
	undo(): void {
		const result = this.store.undo();
		if (result === 'empty') new Notice('Nothing to undo.');
		if (result === 'conflict') {
			new Notice(
				"This can't be undone, because the map has changed since. Nothing was moved.",
			);
		}
	}

	/**
	 * Sends key presses to the current activity.
	 *
	 * Args:
	 *   root: The view's element.
	 */
	private listenToKeys(root: HTMLElement): void {
		root.tabIndex = -1;
		this.registerDomEvent(root, 'keydown', (event) => {
			if (this.activity.handleKey?.(event)) event.preventDefault();
		});
		this.scope = new Scope(this.app.scope);
		this.scope.register(['Mod'], 'z', (event) => {
			const target = event.target as HTMLElement | null;
			if (target?.matches('input, textarea')) return;
			this.undo();
			return false;
		});
	}

	/** Goes back to looking around. */
	browse(): void {
		this.start(new Browsing(this));
	}

	/**
	 * Switches to another activity.
	 *
	 * Args:
	 *   activity: What to do next.
	 */
	start(activity: Activity): void {
		this.activity = activity;
		this.label.setText('');
		this.refresh();
	}

	/** Starts placing the notes that are waiting. */
	startPlacing(): void {
		this.start(new Placing(this));
		// Center an empty map in the space that the panel leaves.
		if (!this.store.realm.notes.size) this.map.fitAll();
	}

	/** Opens the comparison window. */
	openComparison(): void {
		this.browse();
		new ComparisonModal(this).open();
	}

	/**
	 * Opens a note in another tab, so the map stays where it is.
	 *
	 * Args:
	 *   path: The note's path.
	 */
	async openNote(path: string): Promise<void> {
		const file = findNote(this.app, path);
		if (file) await this.app.workspace.getLeaf('tab').openFile(file);
	}

	/** Draws everything again. */
	refresh(): void {
		if (!this.hasMap) return;
		const isReady = this.store.status === 'ready';
		this.contentEl.toggleClass('is-ready', isReady);
		this.renderWelcome();
		if (!isReady) return;
		this.renderToolbar();
		this.renderPanel();
		this.map.setScene(this.activity.decorate(this.buildScene()));
		this.map.resize();
	}

	/** Draws the activity's panel, keeping your place if you're typing. */
	private renderPanel(): void {
		const active = this.panel.ownerDocument.activeElement;
		const isTyping =
			active instanceof HTMLInputElement &&
			this.panel.contains(active) &&
			active.type === 'text';
		if (isTyping) active.blur();
		this.panel.empty();
		this.activity.renderPanel(this.panel);
	}

	/**
	 * Describes the map as it is, before the activity adjusts it.
	 *
	 * Returns:
	 *   The scene.
	 */
	private buildScene(): Scene {
		const { realm } = this.store;
		const notes = [...realm.notes.values()];
		const missing = notes.filter(({ note }) => !findNote(this.app, note));
		return {
			realm,
			titles: new Map(notes.map(({ id, note }) => [id, titleOf(note)])),
			missing: new Set(missing.map(({ id }) => id)),
			areTitlesShown: true,
			outlined: [],
			highlightedId: null,
			selectedNoteId: null,
			selectedIslandId: null,
			heldLandmark: null,
		};
	}

	/** Draws the buttons above the map. */
	private renderToolbar(): void {
		this.toolbar.empty();
		const waiting = listHarbor(this).length;
		const place = addButton(this.toolbar, `Place notes (${waiting})`, () =>
			this.startPlacing(),
		);
		place.disabled = waiting === 0;
		const walk = addButton(this.toolbar, 'Walk', () =>
			this.start(new WalkSetup(this)),
		);
		walk.disabled = this.store.realm.notes.size === 0;
		addButton(this.toolbar, 'Compare', () => this.openComparison());
		const undo = addButton(this.toolbar, 'Undo', () => this.undo());
		undo.disabled = !this.store.canUndo;
		const zoom = this.toolbar.createDiv({ cls: 'archipelago-zoom' });
		this.addIconButton(zoom, 'zoom-out', 'Zoom out', () =>
			this.map.zoom(0.75),
		);
		this.addIconButton(zoom, 'zoom-in', 'Zoom in', () =>
			this.map.zoom(1.33),
		);
		this.addIconButton(zoom, 'maximize', 'Show every island', () =>
			this.map.fitAll(),
		);
		this.renderWarnings();
	}

	/** Says if the file has problems that need a person to fix. */
	private renderWarnings(): void {
		const warnings = describeProblems(
			this.store.realm,
			this.store.badLines,
		);
		for (const text of warnings) {
			this.toolbar.createDiv({ text, cls: 'archipelago-warning' });
		}
	}

	/**
	 * Adds a button with an icon and a spoken label.
	 *
	 * Args:
	 *   parent: Where to add it.
	 *   icon: The icon's name.
	 *   label: What it does.
	 *   onClick: Called when it is pressed.
	 */
	private addIconButton(
		parent: HTMLElement,
		icon: string,
		label: string,
		onClick: () => void,
	): void {
		const button = parent.createEl('button', {
			cls: 'clickable-icon',
			attr: { 'aria-label': label },
		});
		setIcon(button, icon);
		button.addEventListener('click', onClick);
	}

	/** Draws the first screen, or explains why the map isn't there. */
	private renderWelcome(): void {
		this.welcome.empty();
		const { status } = this.store;
		if (status === 'ready') return;
		this.welcome.createEl('h2', { text: 'Archipelago' });
		this.welcome.createEl('p', { text: MESSAGES[status] });
		addButton(
			this.welcome,
			'Choose a folder',
			() => {
				new FolderPicker(this.app, (folder) => {
					void this.createRealm(folder.path);
				}).open();
			},
			true,
		);
	}

	/**
	 * Makes a realm and starts placing.
	 *
	 * Args:
	 *   folder: The folder's path.
	 */
	private async createRealm(folder: string): Promise<void> {
		await this.store.create(folder);
		this.startPlacing();
	}
}

/**
 * Describes problems that came from merging or editing the file by hand.
 *
 * Args:
 *   realm: The realm.
 *   badLines: Lines that couldn't be read.
 *
 * Returns:
 *   One sentence for each kind of problem.
 */
function describeProblems(realm: Realm, badLines: number[]): string[] {
	const { overlapping, touching } = countConflicts(realm);
	const problems: string[] = [];
	if (overlapping) {
		problems.push(
			'Two notes ended up in the same space. Drag the one in front to a new space.',
		);
	}
	if (touching) {
		problems.push('Two islands are touching. Drag one of them away.');
	}
	if (badLines.length) {
		problems.push(
			`The map's file has lines that can't be read: ${badLines.join(', ')}. They were left as they are.`,
		);
	}
	return problems;
}
