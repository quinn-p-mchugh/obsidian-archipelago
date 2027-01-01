/** What the plugin saves in its own `data.json`. The map isn't in here. */

import type { Plugin } from 'obsidian';
import type { PackSettings } from '../art/fit';
import {
	addTime,
	type Comparison,
	renameInComparison,
	type Step,
} from '../core/comparison';
import { renamedPath } from '../core/edits';
import { OWN } from '../core/landmarks';
import type { Answer } from '../core/walk';
import type { SavedView } from '../map/camera';

/** The saved data. */
export interface PluginData {
	/** The realm file's path, or empty before one is made. */
	realmPath: string;
	view: SavedView | null;
	answers: Answer[];
	comparison: Comparison | null;
	/** The folder that holds the person's own packs. */
	artFolder: string;
	/** How to fit each of the person's own packs, by pack ID. */
	packSettings: Record<string, PackSettings>;
}

const DEFAULT_DATA: PluginData = {
	realmPath: '',
	view: null,
	answers: [],
	comparison: null,
	artFolder: 'Archipelago art',
	packSettings: {},
};

/** Loads and saves the plugin's data. */
export class DataStore {
	private data: PluginData = { ...DEFAULT_DATA };
	private lastActionAt = 0;

	constructor(private readonly plugin: Plugin) {}

	/** The current data. */
	get current(): Readonly<PluginData> {
		return this.data;
	}

	/** Reads the data from disk. */
	async load(): Promise<void> {
		const saved = (await this.plugin.loadData()) as
			| Partial<PluginData>
			| null;
		this.data = { ...DEFAULT_DATA, ...saved };
	}

	/**
	 * Changes some of the data and saves it.
	 *
	 * Args:
	 *   values: The values to replace.
	 */
	async update(values: Partial<PluginData>): Promise<void> {
		this.data = { ...this.data, ...values };
		await this.plugin.saveData(this.data);
	}

	/**
	 * Saves one walk result.
	 *
	 * Args:
	 *   answer: The result.
	 */
	async addAnswer(answer: Answer): Promise<void> {
		await this.update({ answers: [...this.data.answers, answer] });
	}

	/**
	 * Changes the comparison and saves it. Does nothing if there isn't one.
	 *
	 * Args:
	 *   change: Returns the updated comparison.
	 */
	async updateComparison(
		change: (comparison: Comparison) => Comparison,
	): Promise<void> {
		const { comparison } = this.data;
		if (comparison) await this.update({ comparison: change(comparison) });
	}

	/** Starts timing, so that time before now isn't counted. */
	startTimer(): void {
		this.lastActionAt = Date.now();
	}

	/**
	 * Counts the time since the last action toward a comparison step.
	 *
	 * Args:
	 *   step: The step being done.
	 */
	async countTime(step: Step): Promise<void> {
		const now = Date.now();
		const seconds = (now - this.lastActionAt) / 1000;
		this.lastActionAt = now;
		await this.updateComparison((it) => addTime(it, step, seconds));
	}

	/**
	 * Follows a renamed file or folder.
	 *
	 * Args:
	 *   oldPath: The path before.
	 *   newPath: The path now.
	 */
	async followRename(oldPath: string, newPath: string): Promise<void> {
		const { comparison, realmPath, artFolder, packSettings } = this.data;
		const followId = (id: string): string => {
			const path = `${artFolder}/${id.slice(OWN.length)}`;
			const renamed = renamedPath(path, oldPath, newPath);
			const isInside = renamed.startsWith(`${artFolder}/`);
			return isInside ? OWN + renamed.slice(artFolder.length + 1) : id;
		};
		const next = {
			realmPath: renamedPath(realmPath, oldPath, newPath),
			comparison:
				comparison && renameInComparison(comparison, oldPath, newPath),
			artFolder: renamedPath(artFolder, oldPath, newPath),
			packSettings: Object.fromEntries(
				Object.entries(packSettings).map(([id, settings]) => [
					followId(id),
					settings,
				]),
			),
		};
		const before = { realmPath, comparison, artFolder, packSettings };
		const isChanged = JSON.stringify(next) !== JSON.stringify(before);
		if (isChanged) await this.update(next);
	}
}
