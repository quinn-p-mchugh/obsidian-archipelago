/** Every pack: the included ones, and those in the person's art folder. */

import { INCLUDED, RUIN_SOURCE } from 'archipelago:packs';
import { type App, normalizePath } from 'obsidian';
import {
	type Credit,
	describeLandmark,
	OWN,
	type Pack,
	packOf,
	type Picture,
} from '../core/landmarks';
import type { DataStore } from '../vault/pluginData';
import { DEFAULT_SETTINGS, type PackSettings } from './fit';
import { RUIN } from './images';

const PICTURE = /\.(png|webp|jpe?g)$/i;
/** The ground for packs that don't have a `tile` picture. */
const GRASS = 'medieval/tile';

/** Finds packs and their pictures. */
export class ArtLibrary {
	private own: Pack[] = [];

	constructor(
		private readonly app: App,
		private readonly data: DataStore,
	) {}

	/** Every pack, with the person's own packs first. */
	get packs(): readonly Pack[] {
		return [...this.own, ...INCLUDED];
	}

	/** Only the packs in the art folder. */
	get ownPacks(): readonly Pack[] {
		return this.own;
	}

	/** The art folder's path. */
	get folder(): string {
		return normalizePath(this.data.current.artFolder);
	}

	/**
	 * Looks through the art folder. Each folder inside it is a pack. This
	 * reads the disk directly, because Obsidian doesn't list hidden folders,
	 * such as the plugin's own.
	 */
	async scan(): Promise<void> {
		const { adapter } = this.app.vault;
		if (!(await adapter.exists(this.folder))) {
			this.own = [];
			return;
		}
		const { folders } = await adapter.list(this.folder);
		const packs = await Promise.all(
			folders.sort().map((path) => this.readPack(path)),
		);
		this.own = packs.filter(({ pictures }) => pictures.length);
	}

	/**
	 * Checks whether the art folder is there.
	 *
	 * Returns:
	 *   True if it exists.
	 */
	folderExists(): Promise<boolean> {
		return this.app.vault.adapter.exists(this.folder);
	}

	/**
	 * Gets the adjustments for a landmark's pack.
	 *
	 * Args:
	 *   landmark: The landmark's ID.
	 *
	 * Returns:
	 *   The adjustments.
	 */
	settingsFor(landmark: string): PackSettings {
		const saved = Object.entries(this.data.current.packSettings).find(
			([id]) => landmark.startsWith(`${id}/`),
		);
		return { ...DEFAULT_SETTINGS, ...saved?.[1] };
	}

	/**
	 * Picks the ground for a landmark.
	 *
	 * Args:
	 *   landmark: The landmark's ID.
	 *
	 * Returns:
	 *   The ID of a tile picture.
	 */
	tileFor(landmark: string): string {
		return packOf(this.packs, landmark)?.tile?.id ?? GRASS;
	}

	/**
	 * Opens a picture so that its pixels can be read.
	 *
	 * Args:
	 *   id: The picture's ID.
	 *
	 * Returns:
	 *   The loaded picture, or null if there isn't one.
	 */
	async open(id: string): Promise<HTMLImageElement | null> {
		if (id === RUIN) return loadImage(RUIN_SOURCE);
		if (id.startsWith(OWN)) return this.openOwn(id);
		const pack = packOf(INCLUDED, id);
		const pictures = [...(pack?.pictures ?? []), pack?.tile];
		const picture = pictures.find((item) => item?.id === id);
		return picture ? loadImage(picture.source) : null;
	}

	/**
	 * Opens a picture from the art folder. Loading it from its address instead
	 * would stop the plugin from reading its pixels.
	 *
	 * Args:
	 *   id: The picture's ID.
	 *
	 * Returns:
	 *   The loaded picture, or null if the file is gone.
	 */
	private async openOwn(id: string): Promise<HTMLImageElement | null> {
		const { adapter } = this.app.vault;
		const path = `${this.folder}/${id.slice(OWN.length)}`;
		if (!(await adapter.exists(path))) return null;
		const url = URL.createObjectURL(
			new Blob([await adapter.readBinary(path)]),
		);
		try {
			return await loadImage(url);
		} finally {
			URL.revokeObjectURL(url);
		}
	}

	/**
	 * Reads one pack from the art folder.
	 *
	 * Args:
	 *   folder: The pack's path.
	 *
	 * Returns:
	 *   The pack.
	 */
	private async readPack(folder: string): Promise<Pack> {
		const { adapter } = this.app.vault;
		const files = await this.listFiles(folder);
		const pictures = files
			.filter((path) => PICTURE.test(path))
			.sort()
			.map((path): Picture => ({
				id: this.idOf(path),
				name: describeLandmark(path),
				source: adapter.getResourcePath(path),
			}));
		const isTile = ({ name }: Picture): boolean => name === 'Tile';
		return {
			id: this.idOf(folder),
			name: folder.split('/').at(-1) ?? folder,
			credits: await this.readCredits(`${folder}/pack.json`),
			pictures: pictures.filter((picture) => !isTile(picture)),
			tile: pictures.find(isTile) ?? null,
		};
	}

	/**
	 * Turns a path in the art folder into an ID. The art folder's own path is
	 * left out, so that it can be moved.
	 *
	 * Args:
	 *   path: The path.
	 *
	 * Returns:
	 *   The ID.
	 */
	private idOf(path: string): string {
		return OWN + path.slice(this.folder.length + 1);
	}

	/**
	 * Lists the files in a folder and the folders inside it.
	 *
	 * Args:
	 *   folder: The folder's path.
	 *
	 * Returns:
	 *   The files' paths.
	 */
	private async listFiles(folder: string): Promise<string[]> {
		const { files, folders } = await this.app.vault.adapter.list(folder);
		const deeper = await Promise.all(
			folders.map((path) => this.listFiles(path)),
		);
		return [...files, ...deeper.flat()];
	}

	/**
	 * Reads a pack's credits. They are optional in the person's own packs.
	 *
	 * Args:
	 *   path: Where they would be.
	 *
	 * Returns:
	 *   The credits, or an empty list.
	 */
	private async readCredits(path: string): Promise<Credit[]> {
		const { adapter } = this.app.vault;
		if (!(await adapter.exists(path))) return [];
		try {
			const details = JSON.parse(await adapter.read(path)) as {
				credits?: Partial<Credit>[];
			};
			return (details.credits ?? []).filter(
				(credit): credit is Credit =>
					typeof credit.title === 'string' &&
					typeof credit.creator === 'string',
			);
		} catch {
			return [];
		}
	}
}

/**
 * Loads a picture.
 *
 * Args:
 *   source: Its address.
 *
 * Returns:
 *   The picture, ready to draw.
 */
async function loadImage(source: string): Promise<HTMLImageElement> {
	const image = new Image();
	image.src = source;
	await image.decode();
	return image;
}
