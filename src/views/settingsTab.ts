/** The plugin's settings: the art folder, each pack's fit, and credits. */

import { Notice, PluginSettingTab, Setting } from 'obsidian';
import { DEFAULT_SETTINGS, type PackSettings } from '../art/fit';
import { fitImage } from '../art/images';
import { type Pack, type Picture } from '../core/landmarks';
import type ArchipelagoPlugin from '../main';
import { addFullCredit } from './credits';

/** Shows the settings. */
export class SettingsTab extends PluginSettingTab {
	constructor(private readonly archipelago: ArchipelagoPlugin) {
		super(archipelago.app, archipelago);
	}

	/** Builds the page. */
	display(): void {
		void this.archipelago.reloadArt().then(() => this.build());
	}

	/** Builds the page once the art folder has been read. */
	private async build(): Promise<void> {
		const { containerEl } = this;
		const { library } = this.archipelago;
		const isThere = await library.folderExists();
		containerEl.empty();
		this.addFolder(isThere);
		for (const pack of library.ownPacks) this.addPack(pack);
		new Setting(containerEl).setName('Art credits').setHeading();
		const packs = library.packs.filter(({ credits }) => credits.length);
		for (const pack of packs) {
			for (const credit of pack.credits) {
				const line = containerEl.createEl('p');
				line.createEl('strong', { text: `${pack.name}: ` });
				addFullCredit(line, credit);
			}
		}
	}

	/**
	 * Adds the art folder setting.
	 *
	 * Args:
	 *   isThere: Whether the folder exists.
	 */
	private addFolder(isThere: boolean): void {
		const { data, library } = this.archipelago;
		const missing = this.countMissing();
		const setting = new Setting(this.containerEl)
			.setName('Art folder')
			.setDesc(
				'For your own landmarks. Each folder inside it is a pack, and each PNG, WebP, or JPEG picture is a landmark. A picture named "tile" becomes the ground.',
			)
			.addText((text) => {
				text.setValue(data.current.artFolder);
				text.inputEl.addEventListener('change', () => {
					void this.changeFolder(text.getValue());
				});
			});
		if (!isThere) {
			setting.addButton((button) =>
				button.setButtonText('Create this folder').onClick(async () => {
					await this.app.vault.createFolder(library.folder);
					this.display();
				}),
			);
		}
		if (missing) {
			this.containerEl.createEl('p', {
				text: `Landmarks on your map whose picture can't be found: ${missing}. Their notes keep their places.`,
				cls: 'archipelago-warning',
			});
		}
	}

	/**
	 * Counts placed landmarks whose picture isn't in any pack.
	 *
	 * Returns:
	 *   How many there are.
	 */
	private countMissing(): number {
		const { library, store } = this.archipelago;
		const known = new Set(
			library.packs.flatMap(({ pictures }) => pictures.map(({ id }) => id)),
		);
		const notes = [...store.realm.notes.values()];
		return notes.filter(({ landmark }) => !known.has(landmark)).length;
	}

	/**
	 * Uses a different art folder.
	 *
	 * Args:
	 *   folder: Its path.
	 */
	private async changeFolder(folder: string): Promise<void> {
		const artFolder = folder.trim();
		if (!artFolder) {
			new Notice('Type the name of a folder in your vault.');
			return;
		}
		await this.archipelago.data.update({ artFolder });
		this.display();
	}

	/**
	 * Adds the settings that fit a pack to its tiles, with an example.
	 *
	 * Args:
	 *   pack: One of the person's own packs.
	 */
	private addPack(pack: Pack): void {
		const { containerEl } = this;
		const { library } = this.archipelago;
		const settings = library.settingsFor(`${pack.id}/`);
		new Setting(containerEl).setName(pack.name).setHeading();
		const example = containerEl.createEl('canvas', {
			attr: {
				width: 256,
				height: 256,
				role: 'img',
				'aria-label': `Example from ${pack.name}`,
			},
			cls: 'archipelago-example',
		});
		const draw = (): void => void this.drawExample(example, pack, settings);
		const change = (values: Partial<PackSettings>): void => {
			Object.assign(settings, values);
			draw();
			void this.savePack(pack.id, settings);
		};
		draw();
		new Setting(containerEl)
			.setName('Pictures have their own ground')
			.setDesc('Turn this on if you see two tiles, one on top of the other.')
			.addToggle((toggle) =>
				toggle
					.setValue(settings.hasGround)
					.onChange((hasGround) => change({ hasGround })),
			);
		new Setting(containerEl).setName('Size').addSlider((slider) =>
			slider
				.setLimits(50, 150, 5)
				.setValue(settings.size * 100)
				.onChange((percent) => change({ size: percent / 100 })),
		);
		new Setting(containerEl).setName('Height off the ground').addSlider(
			(slider) =>
				slider
					.setLimits(-60, 60, 2)
					.setValue(settings.lift)
					.onChange((lift) => change({ lift })),
		);
	}

	/**
	 * Saves a pack's settings and draws the map again.
	 *
	 * Args:
	 *   id: The pack's ID.
	 *   settings: Its settings.
	 */
	private async savePack(id: string, settings: PackSettings): Promise<void> {
		const { data, images } = this.archipelago;
		const packSettings = {
			...data.current.packSettings,
			[id]: { ...settings },
		};
		await data.update({ packSettings });
		images.clear();
	}

	/**
	 * Draws a pack's first picture on its ground.
	 *
	 * Args:
	 *   canvas: Where to draw it.
	 *   pack: The pack.
	 *   settings: Its settings.
	 */
	private async drawExample(
		canvas: HTMLCanvasElement,
		pack: Pack,
		settings: PackSettings,
	): Promise<void> {
		const { library } = this.archipelago;
		const [first] = pack.pictures as [Picture];
		const [tile, picture] = await Promise.all([
			library.open(library.tileFor(first.id)),
			library.open(first.id).catch(() => null),
		]);
		const context = canvas.getContext('2d');
		if (!context) return;
		context.clearRect(0, 0, canvas.width, canvas.height);
		const ground = { ...DEFAULT_SETTINGS, hasGround: true };
		const layers = [
			!settings.hasGround && tile && fitImage(tile, ground),
			picture && fitImage(picture, settings),
		];
		for (const layer of layers) {
			if (layer) context.drawImage(layer.canvas, 0, 0);
		}
	}
}
