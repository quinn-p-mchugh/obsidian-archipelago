/** Lets you search for a folder by name. */

import { type App, FuzzySuggestModal, type TFolder } from 'obsidian';
import { listFolders, listNotes } from '../vault/notes';
import { countNotes } from './activity';

/** A searchable list of folders, with how many notes each one holds. */
export class FolderPicker extends FuzzySuggestModal<TFolder> {
	constructor(
		app: App,
		private readonly onChoose: (folder: TFolder) => void,
	) {
		super(app);
		this.setPlaceholder('Choose a folder of notes to remember');
	}

	/**
	 * Lists the choices.
	 *
	 * Returns:
	 *   Every folder that has notes in it.
	 */
	getItems(): TFolder[] {
		return listFolders(this.app).filter(
			({ path }) => listNotes(this.app, path).length > 0,
		);
	}

	/**
	 * Describes a folder.
	 *
	 * Args:
	 *   folder: The folder.
	 *
	 * Returns:
	 *   Its path and how many notes it holds.
	 */
	getItemText(folder: TFolder): string {
		const count = countNotes(listNotes(this.app, folder.path).length);
		const name = folder.path === '/' ? 'Whole vault' : folder.path;
		return `${name} (${count})`;
	}

	/**
	 * Reports the choice.
	 *
	 * Args:
	 *   folder: The chosen folder.
	 */
	onChooseItem(folder: TFolder): void {
		this.onChoose(folder);
	}
}
