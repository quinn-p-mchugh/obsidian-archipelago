/** Keeps the realm in memory in step with its file. */

import { type App, getFrontMatterInfo, parseYaml, TFile } from 'obsidian';
import { applyChange, followRename, renamedPath } from '../core/edits';
import { History } from '../core/history';
import { type Change, emptyRealm, type Realm } from '../core/realm';
import {
	createRealmFile,
	editRealmFile,
	parseRealmFile,
	UnreadableRealmError,
} from '../core/realmFile';
import { findNote, isRealm } from './notes';
import type { DataStore } from './pluginData';

/** Whether there is a usable realm. */
export type RealmStatus = 'none' | 'missing' | 'unreadable' | 'ready';

/** Reads the realm, saves edits to it, and undoes them. */
export class RealmStore {
	realm: Realm = emptyRealm();
	status: RealmStatus = 'none';
	/** The folder whose notes can be placed. */
	folder = '/';
	/** Lines in the file that couldn't be used. */
	badLines: number[] = [];

	private history = new History();
	private readonly listeners = new Set<() => void>();
	private saving: Promise<void> = Promise.resolve();
	private unsaved = 0;

	constructor(
		private readonly app: App,
		private readonly data: DataStore,
		private readonly onError: (message: string) => void,
	) {}

	/** Whether there is anything to undo. */
	get canUndo(): boolean {
		return !this.history.isEmpty;
	}

	/**
	 * Calls a function whenever the realm changes.
	 *
	 * Args:
	 *   listener: The function to call.
	 *
	 * Returns:
	 *   A function that stops the calls.
	 */
	subscribe(listener: () => void): () => void {
		this.listeners.add(listener);
		return () => this.listeners.delete(listener);
	}

	/** Tells everyone who is watching that something changed. */
	private notify(): void {
		for (const listener of this.listeners) listener();
	}

	/**
	 * Reads the realm from its file. If none was chosen, such as on a second
	 * device, it looks for one in the vault.
	 */
	async load(): Promise<void> {
		if (!this.data.current.realmPath) {
			const found = this.app.vault
				.getMarkdownFiles()
				.find((file) => isRealm(this.app, file));
			if (found) await this.data.update({ realmPath: found.path });
		}
		const { realmPath } = this.data.current;
		const file = findNote(this.app, realmPath);
		if (file) this.read(await this.app.vault.read(file));
		else this.setUnavailable(realmPath ? 'missing' : 'none');
		this.notify();
	}

	/**
	 * Updates the realm from its file's text.
	 *
	 * Args:
	 *   text: The text.
	 */
	private read(text: string): void {
		try {
			const { realm, badLines } = parseRealmFile(text);
			this.realm = realm;
			this.badLines = badLines;
			this.folder = readFolder(text);
			this.status = 'ready';
		} catch (error) {
			if (!(error instanceof UnreadableRealmError)) throw error;
			this.setUnavailable('unreadable');
		}
	}

	/**
	 * Clears the realm when its file can't be used.
	 *
	 * Args:
	 *   status: Why it can't be used.
	 */
	private setUnavailable(status: RealmStatus): void {
		this.realm = emptyRealm();
		this.badLines = [];
		this.status = status;
	}

	/**
	 * Makes a realm for a folder and opens it.
	 *
	 * Args:
	 *   folder: The folder's path. `/` means the whole vault.
	 */
	async create(folder: string): Promise<void> {
		const name = folder === '/' ? 'My' : folder.split('/').at(-1);
		const path = this.freePath(`${name} realm`);
		await this.app.vault.create(path, createRealmFile(folder));
		this.history = new History();
		await this.data.update({ realmPath: path, view: null });
		await this.load();
	}

	/**
	 * Finds a file name that isn't taken.
	 *
	 * Args:
	 *   name: The name to start from.
	 *
	 * Returns:
	 *   A path at the top of the vault.
	 */
	private freePath(name: string): string {
		const { vault } = this.app;
		let path = `${name}.md`;
		for (let number = 2; vault.getAbstractFileByPath(path); number++) {
			path = `${name} ${number}.md`;
		}
		return path;
	}

	/**
	 * Makes an edit, shows it right away, and saves it.
	 *
	 * Args:
	 *   change: The edit, or null if it wasn't possible.
	 *
	 * Returns:
	 *   True if the edit was made.
	 */
	edit(change: Change | null): boolean {
		if (!change || this.status !== 'ready') return false;
		this.history.record(this.realm, change);
		this.apply(change);
		return true;
	}

	/**
	 * Takes back the last edit.
	 *
	 * Returns:
	 *   Whether it was undone, there was nothing to undo, or the map changed
	 *   somewhere else in the meantime.
	 */
	undo(): 'undone' | 'empty' | 'conflict' {
		const result = this.history.undo(this.realm);
		if (result.kind !== 'ready') {
			this.notify();
			return result.kind;
		}
		this.apply(result.change);
		return 'undone';
	}

	/**
	 * Shows a change and queues it to be saved.
	 *
	 * Args:
	 *   change: The change.
	 */
	private apply(change: Change): void {
		if (!change.size) return;
		this.realm = applyChange(this.realm, change);
		this.unsaved++;
		this.saving = this.saving.then(() => this.save(change));
		this.notify();
	}

	/**
	 * Writes a change to the newest version of the file.
	 *
	 * Args:
	 *   change: The change.
	 */
	private async save(change: Change): Promise<void> {
		try {
			const file = findNote(this.app, this.data.current.realmPath);
			if (!file) throw new Error('The realm file is missing.');
			const text = await this.app.vault.process(file, (newest) =>
				editRealmFile(newest, change),
			);
			this.unsaved--;
			if (!this.unsaved) this.read(text);
		} catch (error) {
			this.unsaved--;
			const reason = error instanceof Error ? error.message : '';
			this.onError(`Your last change wasn't saved. ${reason}`);
			if (!this.unsaved) await this.load();
		}
		this.notify();
	}

	/**
	 * Waits until every edit so far is in the file.
	 *
	 * Returns:
	 *   A promise that ends when saving does.
	 */
	whenSaved(): Promise<void> {
		return this.saving;
	}

	/**
	 * Reloads if the realm file was changed by sync or by hand. Skipped while
	 * an edit is being saved, because saving reads the newest file anyway.
	 *
	 * Args:
	 *   path: The file that changed.
	 */
	async handleFileChange(path: string): Promise<void> {
		if (path === this.data.current.realmPath && !this.unsaved) {
			await this.load();
		}
	}

	/**
	 * Keeps landmarks attached to renamed or moved notes.
	 *
	 * Args:
	 *   oldPath: The path of the file or folder before.
	 *   newPath: Its path now.
	 */
	async handleRename(oldPath: string, newPath: string): Promise<void> {
		await this.data.followRename(oldPath, newPath);
		this.history.followRename(oldPath, newPath);
		if (this.status !== 'ready') return;
		this.apply(followRename(this.realm, oldPath, newPath));
		const folder = renamedPath(this.folder, oldPath, newPath);
		if (folder !== this.folder) await this.changeFolder(folder);
	}

	/**
	 * Uses notes from a different folder. Placed notes stay where they are.
	 *
	 * Args:
	 *   folder: The folder's path.
	 */
	private async changeFolder(folder: string): Promise<void> {
		this.folder = folder;
		await this.whenSaved();
		const file = findNote(this.app, this.data.current.realmPath);
		if (!(file instanceof TFile)) return;
		await this.app.fileManager.processFrontMatter(
			file,
			(properties: Record<string, unknown>) => {
				properties.folders = [folder];
			},
		);
		this.notify();
	}
}

/**
 * Reads the realm's folder from the file's properties.
 *
 * Args:
 *   text: The file's text.
 *
 * Returns:
 *   The first folder listed, or `/` if there isn't one.
 */
function readFolder(text: string): string {
	const { frontmatter } = getFrontMatterInfo(text);
	try {
		const properties = parseYaml(frontmatter) as {
			folders?: unknown;
		} | null;
		const folders = properties?.folders;
		const first: unknown = Array.isArray(folders) ? folders[0] : folders;
		return typeof first === 'string' && first ? first : '/';
	} catch {
		return '/';
	}
}
