/** Finds and reads notes. Nothing here ever changes one. */

import { type App, getFrontMatterInfo, TFile, TFolder } from 'obsidian';

/**
 * Lists the notes in a folder and its subfolders.
 *
 * Args:
 *   app: The Obsidian app.
 *   folder: The folder's path. `/` means the whole vault.
 *
 * Returns:
 *   The notes, in alphabetical order by path. Realm files are left out.
 */
export function listNotes(app: App, folder: string): TFile[] {
	const prefix = folder === '/' ? '' : `${folder}/`;
	return app.vault
		.getMarkdownFiles()
		.filter((file) => file.path.startsWith(prefix) && !isRealm(app, file))
		.sort((a, b) => a.path.localeCompare(b.path));
}

/**
 * Checks whether a file is a realm, going by its properties.
 *
 * Args:
 *   app: The Obsidian app.
 *   file: The file to check.
 *
 * Returns:
 *   True if it holds a map.
 */
export function isRealm(app: App, file: TFile): boolean {
	const frontmatter = app.metadataCache.getFileCache(file)?.frontmatter;
	return frontmatter?.archipelago === 'realm';
}

/**
 * Finds a note.
 *
 * Args:
 *   app: The Obsidian app.
 *   path: The note's path.
 *
 * Returns:
 *   The file, or null if there isn't one.
 */
export function findNote(app: App, path: string): TFile | null {
	const file = app.vault.getAbstractFileByPath(path);
	return file instanceof TFile ? file : null;
}

/**
 * Finds a note's title from its path.
 *
 * Args:
 *   path: The note's path.
 *
 * Returns:
 *   The file name without its folder or `.md`.
 */
export function titleOf(path: string): string {
	return path.slice(path.lastIndexOf('/') + 1).replace(/\.md$/i, '');
}

/**
 * Names the folder a note is in.
 *
 * Args:
 *   path: The note's path.
 *
 * Returns:
 *   The closest folder's name, or an empty string at the top of the vault.
 */
export function folderNameOf(path: string): string {
	return path.split('/').at(-2) ?? '';
}

/**
 * Reads a note without its properties.
 *
 * Args:
 *   app: The Obsidian app.
 *   path: The note's path.
 *
 * Returns:
 *   The note's text, or null if it can't be found.
 */
export async function readBody(app: App, path: string): Promise<string | null> {
	const file = findNote(app, path);
	if (!file) return null;
	const text = await app.vault.cachedRead(file);
	return text.slice(getFrontMatterInfo(text).contentStart).trim();
}

/**
 * Reads the first words of a note.
 *
 * Args:
 *   app: The Obsidian app.
 *   path: The note's path.
 *   length: The most characters to return.
 *
 * Returns:
 *   The start of the note, with an ellipsis if there is more.
 */
export async function readExcerpt(
	app: App,
	path: string,
	length: number,
): Promise<string> {
	const text = (await readBody(app, path)) ?? '';
	if (!text) return 'Empty note';
	return text.length > length ? `${text.slice(0, length).trimEnd()}…` : text;
}

/**
 * Lists every folder in the vault.
 *
 * Args:
 *   app: The Obsidian app.
 *
 * Returns:
 *   The folders, starting with the vault itself.
 */
export function listFolders(app: App): TFolder[] {
	return app.vault
		.getAllLoadedFiles()
		.filter((file): file is TFolder => file instanceof TFolder)
		.sort((a, b) => a.path.localeCompare(b.path));
}
