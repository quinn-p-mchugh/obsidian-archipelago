import { debounce, Notice, Plugin } from 'obsidian';
import { ImageSet } from './art/images';
import { ArtLibrary } from './art/library';
import { DataStore } from './vault/pluginData';
import { RealmStore } from './vault/realmStore';
import { MAP_VIEW, MapView } from './views/mapView';
import { SettingsTab } from './views/settingsTab';

/** Waits this long for more files, such as while a pack is unzipped. */
const ART_DELAY_MS = 500;

/** The plugin's entry point. It connects Obsidian to the map. */
export default class ArchipelagoPlugin extends Plugin {
	data!: DataStore;
	store!: RealmStore;
	library!: ArtLibrary;
	images!: ImageSet;
	private readonly reloadArtSoon = debounce(
		() => void this.reloadArt(),
		ART_DELAY_MS,
		true,
	);

	/** Loads the map and adds the view and commands. */
	async onload(): Promise<void> {
		this.data = new DataStore(this);
		await this.data.load();
		this.store = new RealmStore(
			this.app,
			this.data,
			(message) => new Notice(message, 10000),
		);
		this.library = new ArtLibrary(this.app, this.data);
		this.images = new ImageSet(this.library, () => this.redrawMaps());
		this.registerView(MAP_VIEW, (leaf) => new MapView(leaf, this));
		this.addRibbonIcon('map', 'Open map', () => void this.openMap());
		this.addCommands();
		this.addSettingTab(new SettingsTab(this));
		this.app.workspace.onLayoutReady(() => void this.start());
	}

	/** Reads the map once Obsidian knows about every file, then watches it. */
	private async start(): Promise<void> {
		await this.reloadArt();
		await this.store.load();
		const { vault } = this.app;
		const reload = (path: string): void => {
			void this.store.handleFileChange(path);
			if (path.startsWith(`${this.library.folder}/`)) this.reloadArtSoon();
		};
		this.registerEvent(
			vault.on('rename', (file, oldPath) => {
				void this.store.handleRename(oldPath, file.path);
				this.reloadArtSoon();
			}),
		);
		this.registerEvent(vault.on('modify', (file) => reload(file.path)));
		this.registerEvent(
			vault.on('create', (file) => {
				reload(file.path);
				this.refreshViews();
			}),
		);
		this.registerEvent(
			vault.on('delete', (file) => {
				reload(file.path);
				this.refreshViews();
			}),
		);
	}

	/** Adds the commands. */
	private addCommands(): void {
		this.addCommand({
			id: 'open-map',
			name: 'Open map',
			callback: () => void this.openMap(),
		});
		this.addCommand({
			id: 'place-notes',
			name: 'Place notes',
			callback: async () => {
				const view = await this.openMap();
				if (this.store.status === 'ready') view?.startPlacing();
			},
		});
	}

	/** Reads the data again after it changes on another device. */
	async onExternalSettingsChange(): Promise<void> {
		await this.data.load();
		await this.reloadArt();
		await this.store.load();
	}

	/** Looks through the art folder again, and draws the maps with it. */
	async reloadArt(): Promise<void> {
		await this.library.scan();
		this.images.clear();
	}

	/** Draws the pictures on every open map again. */
	private redrawMaps(): void {
		for (const { view } of this.app.workspace.getLeavesOfType(MAP_VIEW)) {
			if (view instanceof MapView) view.redraw();
		}
	}

	/** Draws every open map again, such as after a note is added. */
	private refreshViews(): void {
		for (const { view } of this.app.workspace.getLeavesOfType(MAP_VIEW)) {
			if (view instanceof MapView) view.refresh();
		}
	}

	/**
	 * Shows the map, using its tab if one is open.
	 *
	 * Returns:
	 *   The map view, or null if it couldn't be opened.
	 */
	private async openMap(): Promise<MapView | null> {
		const { workspace } = this.app;
		const leaf =
			workspace.getLeavesOfType(MAP_VIEW)[0] ?? workspace.getLeaf('tab');
		await leaf.setViewState({ type: MAP_VIEW, active: true });
		await workspace.revealLeaf(leaf);
		return leaf.view instanceof MapView ? leaf.view : null;
	}
}
