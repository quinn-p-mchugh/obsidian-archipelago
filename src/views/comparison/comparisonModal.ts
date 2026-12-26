/** The window that guides you through the map-or-list comparison. */

import { Component, Modal, Notice } from 'obsidian';
import {
	addProgress,
	type Comparison,
	createComparison,
	currentStep,
	finishStep,
	opensAt,
	remaining,
	SIDE_SIZE,
	type Step,
	STEPS,
	timeSpent,
} from '../../core/comparison';
import { findByPath } from '../../core/realm';
import { listNotes, titleOf } from '../../vault/notes';
import { addButton, countNotes } from '../activity';
import type { MapView } from '../mapView';
import { pressKey } from '../recall';
import { startComparisonWalk } from '../walking';
import { NoteRun, type RunOptions } from './noteRun';
import { renderCheck, renderResult, renderWriting } from './finalTest';

const STEP_NAMES: Readonly<Record<Step, string>> = {
	place: `Place ${SIDE_SIZE} notes on the map`,
	read: `Read ${SIDE_SIZE} notes in a list`,
	'walk-1': 'Walk the map notes',
	'list-1': 'Practice the list notes',
	'list-2': 'Practice the list notes again',
	'walk-2': 'Walk the map notes again',
	write: 'Write down every note you remember',
	check: 'Check what you wrote',
	recall: `Recall all ${SIDE_SIZE * 2} notes from their titles`,
};

/** Shows the steps, and runs the ones that don't need the map. */
export class ComparisonModal extends Modal {
	private readonly component = new Component();

	constructor(private readonly view: MapView) {
		super(view.app);
	}

	/** The comparison in progress, if any. */
	private get comparison(): Comparison | null {
		return this.view.data.current.comparison;
	}

	/** Builds the window. */
	onOpen(): void {
		this.component.load();
		this.modalEl.addClass('archipelago-comparison');
		this.contentEl.addEventListener('keydown', (event) => {
			if (pressKey(this.contentEl, event)) event.preventDefault();
		});
		this.render();
	}

	/** Cleans up. */
	onClose(): void {
		this.component.unload();
		this.contentEl.empty();
	}

	/** Shows the introduction, the steps, or the result. */
	private render(): void {
		this.contentEl.empty();
		this.setTitle('Does the map help you remember?');
		const { comparison } = this;
		if (!comparison) this.renderIntroduction();
		else if (currentStep(comparison)) this.renderSteps(comparison);
		else {
			renderResult(this.contentEl, comparison);
			this.addEndButton('Clear this result');
		}
	}

	/** Explains the comparison and offers to start. */
	private renderIntroduction(): void {
		const { contentEl } = this;
		const paths = this.listCandidates();
		const needed = SIDE_SIZE * 2;
		contentEl.createEl('p', {
			text: `This picks ${needed} notes at random. ${SIDE_SIZE} go on the map, and ${SIDE_SIZE} stay in a list. You practice both the same way today and in two days. A week from now, you see which ones you remember.`,
		});
		contentEl.createEl('p', {
			text: 'Between sessions, try not to open these notes or look at the map.',
		});
		contentEl.createEl('p', {
			text: `${countNotes(paths.length)} in this folder can be used.`,
		});
		if (paths.length < needed) {
			contentEl.createEl('p', {
				text: `You need at least ${needed} notes that aren't on the map yet.`,
				cls: 'archipelago-warning',
			});
			return;
		}
		const buttons = contentEl.createDiv({ cls: 'archipelago-buttons' });
		addButton(buttons, 'Start', () => void this.begin(paths), true);
	}

	/**
	 * Lists the notes that could be picked. Notes already on the map are left
	 * out, because you know them better.
	 *
	 * Returns:
	 *   Their paths.
	 */
	private listCandidates(): string[] {
		const { store } = this.view;
		return listNotes(this.app, store.folder)
			.map(({ path }) => path)
			.filter((path) => !findByPath(store.realm, path));
	}

	/**
	 * Picks the notes and shows the first step.
	 *
	 * Args:
	 *   paths: The notes to pick from.
	 */
	private async begin(paths: string[]): Promise<void> {
		await this.view.data.update({ comparison: createComparison(paths) });
		this.view.refresh();
		this.render();
	}

	/**
	 * Shows every step, and a button for the next one.
	 *
	 * Args:
	 *   comparison: The comparison.
	 */
	private renderSteps(comparison: Comparison): void {
		const next = currentStep(comparison) as Step;
		const list = this.contentEl.createEl('ol');
		for (const step of STEPS) {
			const isDone = comparison.finished[step] !== undefined;
			const item = list.createEl('li', {
				text: `${STEP_NAMES[step]}${isDone ? ' (done)' : ''}`,
				cls: isDone ? 'archipelago-muted' : '',
			});
			if (step === next) item.addClass('is-next');
		}
		const { map, list: listTime } = timeSpent(comparison);
		this.contentEl.createEl('p', {
			text: `Time so far: ${describeMinutes(map)} on the map, ${describeMinutes(listTime)} on the list. Try to keep them close.`,
		});
		this.renderNextButton(comparison, next);
		this.addEndButton('End this comparison');
	}

	/**
	 * Adds the button for the next step, or says when it opens.
	 *
	 * Args:
	 *   comparison: The comparison.
	 *   step: The next step.
	 */
	private renderNextButton(comparison: Comparison, step: Step): void {
		const opens = opensAt(comparison, step);
		if (opens > Date.now()) {
			const when = new Date(opens).toLocaleString(undefined, {
				weekday: 'long',
				month: 'long',
				day: 'numeric',
				hour: 'numeric',
				minute: '2-digit',
			});
			this.contentEl.createEl('p', {
				text: `You're done for now. The next step opens ${when}.`,
				cls: 'archipelago-next',
			});
			return;
		}
		const buttons = this.contentEl.createDiv({
			cls: 'archipelago-buttons',
		});
		addButton(buttons, STEP_NAMES[step], () => this.run(step), true);
	}

	/**
	 * Adds a button that ends the comparison after a second press.
	 *
	 * Args:
	 *   label: The button's label.
	 */
	private addEndButton(label: string): void {
		const buttons = this.contentEl.createDiv({
			cls: 'archipelago-buttons',
		});
		let isSure = false;
		const button = addButton(buttons, label, () => {
			if (!isSure) {
				isSure = true;
				button.setText('Delete its results? Press again to confirm');
				return;
			}
			void this.end();
		});
	}

	/** Deletes the comparison. The map and notes are not touched. */
	private async end(): Promise<void> {
		await this.view.data.update({ comparison: null });
		this.view.refresh();
		new Notice('Comparison ended. Your map and notes are unchanged.');
		this.render();
	}

	/**
	 * Starts a step.
	 *
	 * Args:
	 *   step: The step.
	 */
	private run(step: Step): void {
		const { comparison, view } = this;
		if (!comparison) return;
		view.data.startTimer();
		switch (step) {
			case 'place':
				this.close();
				view.startPlacing();
				break;
			case 'walk-1':
			case 'walk-2':
				this.close();
				startComparisonWalk(view, step);
				break;
			case 'read':
			case 'list-1':
			case 'list-2':
				this.runList(comparison, step);
				break;
			case 'write':
				this.showWriting();
				break;
			case 'check':
				this.showCheck(comparison);
				break;
			case 'recall':
				this.runRecall(comparison);
				break;
		}
	}

	/**
	 * Marks a step as finished and shows the steps again.
	 *
	 * Args:
	 *   step: The step.
	 *   values: Results to save with it.
	 */
	private async finish(
		step: Step,
		values: Partial<Comparison> = {},
	): Promise<void> {
		await this.view.data.updateComparison((it) =>
			finishStep({ ...it, ...values }, step, Date.now()),
		);
		this.view.refresh();
		this.render();
	}

	/**
	 * Goes through notes, saving after each one.
	 *
	 * Args:
	 *   step: The step.
	 *   options: What to show and how to finish.
	 */
	private startRun(
		step: Step,
		options: Omit<RunOptions, 'onAnswer'> & Partial<RunOptions>,
	): void {
		const { data } = this.view;
		new NoteRun(this.app, this.component, this.contentEl, {
			onAnswer: async (path) => {
				await data.countTime(step);
				await data.updateComparison((it) => addProgress(it, path));
			},
			...options,
		});
	}

	/**
	 * Reads or practices the list. Practice asks for each note by its number,
	 * the way a walk asks by landmark.
	 *
	 * Args:
	 *   comparison: The comparison.
	 *   step: The step.
	 */
	private runList(
		comparison: Comparison,
		step: 'read' | 'list-1' | 'list-2',
	): void {
		const isReading = step === 'read';
		const { listNotes: paths } = comparison;
		this.startRun(step, {
			items: remaining(comparison, paths).map((path) => {
				const number = paths.indexOf(path) + 1;
				return {
					path,
					prompt: isReading
						? `Number ${number} on your list`
						: `What's number ${number} on your list?`,
				};
			}),
			alreadyDone: comparison.progress.length,
			isReading,
			mustRate: false,
			onFinish: async () => {
				if (isReading) this.offerRereading();
				else await this.finish(step);
			},
		});
	}

	/** Lets you read the list again, to spend as long on it as on the map. */
	private offerRereading(): void {
		const { comparison, contentEl } = this;
		if (!comparison) return;
		contentEl.empty();
		const { map, list } = timeSpent(comparison);
		contentEl.createEl('p', {
			text: `You spent ${describeMinutes(map)} placing notes and ${describeMinutes(list)} reading the list. For a fair result, keep reading until they're about the same.`,
		});
		const buttons = contentEl.createDiv({ cls: 'archipelago-buttons' });
		const isShort = list < map * 0.8;
		addButton(
			buttons,
			'Read the list again',
			() => void this.readAgain(),
			isShort,
		);
		const done = (): void => void this.finish('read');
		addButton(buttons, "I'm done reading", done, !isShort);
	}

	/** Starts the list from the top. */
	private async readAgain(): Promise<void> {
		const { data } = this.view;
		await data.updateComparison((it) => ({ ...it, progress: [] }));
		if (this.comparison) this.runList(this.comparison, 'read');
	}

	/** Asks for every note you remember, with nothing to help. */
	private showWriting(): void {
		const { data } = this.view;
		renderWriting(
			this.contentEl,
			this.comparison?.written ?? '',
			(written) => data.updateComparison((it) => ({ ...it, written })),
			(written) => void this.finish('write', { written }),
		);
	}

	/**
	 * Asks which notes you wrote down.
	 *
	 * Args:
	 *   comparison: The comparison.
	 */
	private showCheck(comparison: Comparison): void {
		renderCheck(this.contentEl, comparison, (remembered) => {
			void this.finish('check', { remembered });
		});
	}

	/**
	 * Asks what each note says, from its title.
	 *
	 * Args:
	 *   comparison: The comparison.
	 */
	private runRecall(comparison: Comparison): void {
		const { data } = this.view;
		this.startRun('recall', {
			items: remaining(comparison, comparison.testOrder).map((path) => ({
				path,
				prompt: `What does "${titleOf(path)}" say?`,
			})),
			alreadyDone: comparison.progress.length,
			isReading: false,
			mustRate: true,
			onAnswer: async (path, rating) => {
				if (!rating) return;
				await data.updateComparison((it) =>
					addProgress(
						{
							...it,
							recalled: { ...it.recalled, [path]: rating },
						},
						path,
					),
				);
			},
			onFinish: () => this.finish('recall'),
		});
	}
}

/**
 * Describes a length of time.
 *
 * Args:
 *   seconds: The time in seconds.
 *
 * Returns:
 *   Text such as "4 min".
 */
function describeMinutes(seconds: number): string {
	return `${Math.round(seconds / 60)} min`;
}
