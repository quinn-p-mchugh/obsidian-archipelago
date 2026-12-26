/** A walk in progress. */

import {
	addProgress,
	finishStep,
	remaining,
	type Step,
} from '../core/comparison';
import { islandLabel } from '../core/labels';
import type { NoteLine } from '../core/realm';
import {
	type Guess,
	GUESS_RATINGS,
	judgeGuess,
	planRoute,
	type Rating,
	Walk,
	type WalkMode,
} from '../core/walk';
import type { Hit, Scene } from '../map/scene';
import { findNote, titleOf } from '../vault/notes';
import { type Activity, addButton, type MapHost } from './activity';
import { pressKey, RecallPanel } from './recall';

/** The parts of the comparison that are walks. */
export type WalkStep = Extract<Step, 'walk-1' | 'walk-2'>;

const GUESS_MESSAGES: Readonly<Record<Guess, string>> = {
	right: "That's it.",
	close: "Close, it's next door.",
	wrong: 'Not there. This is the place.',
};

/**
 * Starts a walk.
 *
 * Args:
 *   host: The map view.
 *   mode: What to recall.
 *   noteIds: The notes to visit.
 *   step: The comparison step this belongs to, if any.
 */
export function startWalk(
	host: MapHost,
	mode: WalkMode,
	noteIds: readonly string[],
	step?: WalkStep,
): void {
	const { realm } = host.store;
	const notes = noteIds
		.flatMap((id) => realm.notes.get(id) ?? [])
		.filter(({ note }) => findNote(host.app, note));
	const walk = new Walk(mode, planRoute(realm, notes));
	host.start(new Walking(host, walk, step));
}

/**
 * Starts or resumes one of the comparison's walks.
 *
 * Args:
 *   host: The map view.
 *   step: Which walk.
 */
export function startComparisonWalk(host: MapHost, step: WalkStep): void {
	const { comparison } = host.data.current;
	if (!comparison) return;
	const left = new Set(remaining(comparison, comparison.mapNotes));
	const ids = [...host.store.realm.notes.values()]
		.filter(({ note }) => left.has(note))
		.map(({ id }) => id);
	startWalk(host, 'here', ids, step);
}

/** Takes you from note to note and records how it goes. */
export class Walking implements Activity {
	private guess: Guess | null = null;
	private panel: HTMLElement | null = null;
	/** The question on screen, kept so that redrawing doesn't reset it. */
	private question: { id: string; box: HTMLElement } | null = null;

	constructor(
		private readonly host: MapHost,
		private readonly walk: Walk,
		private readonly step?: WalkStep,
	) {
		host.data.startTimer();
		if (this.current) this.arrive();
		else void this.finishComparisonStep();
	}

	/** The note being asked about, or undefined at the end. */
	private get current(): NoteLine | undefined {
		const id = this.walk.currentId;
		return id === undefined
			? undefined
			: this.host.store.realm.notes.get(id);
	}

	/** Moves the map to the next landmark, unless you have to find it. */
	private arrive(): void {
		const id = this.walk.currentId;
		if (id !== undefined && this.walk.mode === 'here') {
			this.host.map.flyToNote(id);
		}
	}

	/**
	 * Hides the titles, and points out the landmark if it may be shown.
	 *
	 * Args:
	 *   scene: The scene to adjust.
	 *
	 * Returns:
	 *   The adjusted scene.
	 */
	decorate(scene: Scene): Scene {
		const isShown = this.walk.mode === 'here' || this.guess !== null;
		const highlightedId = isShown ? (this.walk.currentId ?? null) : null;
		return { ...scene, areTitlesShown: false, highlightedId };
	}

	/**
	 * Checks a guess in "Where is it?". Other taps do nothing.
	 *
	 * Args:
	 *   hit: What was tapped.
	 */
	handleTap(hit: Hit): void {
		const { current } = this;
		if (this.walk.mode !== 'where' || this.guess || !current) return;
		if (!hit.noteId) return;
		this.guess = judgeGuess(this.host.store.realm, current.id, hit.noteId);
		if (this.guess !== 'right') this.host.map.flyToNote(current.id);
		this.host.refresh();
	}

	/**
	 * Responds to Space, H, 1, 2, 3, and Escape.
	 *
	 * Args:
	 *   event: The key press.
	 *
	 * Returns:
	 *   True if the key did something.
	 */
	handleKey(event: KeyboardEvent): boolean {
		if (event.key === 'Escape') {
			this.host.browse();
			return true;
		}
		return this.panel !== null && pressKey(this.panel, event);
	}

	/**
	 * Shows the current question, or the summary at the end.
	 *
	 * Args:
	 *   panel: Where to draw it.
	 */
	renderPanel(panel: HTMLElement): void {
		this.panel = panel;
		const id = this.walk.currentId;
		if (id === undefined) {
			this.renderSummary(panel);
			return;
		}
		const { current } = this;
		if (!current) {
			// The note was taken off the map during the walk.
			this.walk.answer(null);
			this.arrive();
			this.host.refresh();
			return;
		}
		this.renderProgress(panel);
		if (this.walk.mode === 'where') this.renderSearch(panel, current);
		else this.renderQuestion(panel, current);
	}

	/**
	 * Shows how far along the walk is, with a way to stop.
	 *
	 * Args:
	 *   panel: Where to draw it.
	 */
	private renderProgress(panel: HTMLElement): void {
		const row = panel.createDiv({ cls: 'archipelago-progress' });
		row.createSpan({ text: this.walk.progress });
		addButton(row, 'Stop', () => this.host.browse());
	}

	/**
	 * Asks what stands at the landmark.
	 *
	 * Args:
	 *   panel: Where to draw it.
	 *   note: The note.
	 */
	private renderQuestion(panel: HTMLElement, note: NoteLine): void {
		if (this.question?.id === note.id) {
			panel.appendChild(this.question.box);
			return;
		}
		const { app, component } = this.host;
		const box = panel.createDiv();
		this.question = { id: note.id, box };
		new RecallPanel(app, component, box, {
			prompt: "What's here?",
			path: note.note,
			hint: note.why,
			onAnswer: (rating) => void this.answer(rating),
		});
	}

	/**
	 * Asks where a note is, or says how the guess went.
	 *
	 * Args:
	 *   panel: Where to draw it.
	 *   note: The note.
	 */
	private renderSearch(panel: HTMLElement, note: NoteLine): void {
		panel.createEl('h3', { text: `Where is ${titleOf(note.note)}?` });
		const { guess } = this;
		if (!guess) {
			panel.createEl('p', { text: 'Tap its landmark.' });
			return;
		}
		const place = islandLabel(this.host.store.realm, note.on);
		panel.createEl('p', {
			text: `${GUESS_MESSAGES[guess]} It's on ${place}.`,
			attr: { role: 'status' },
		});
		const buttons = panel.createDiv({ cls: 'archipelago-buttons' });
		const next = addButton(
			buttons,
			'Next',
			() => void this.answer(GUESS_RATINGS[guess]),
			true,
		);
		next.dataset.key = ' ';
		next.focus({ preventScroll: true });
	}

	/**
	 * Saves how a note went, and goes to the next one.
	 *
	 * Args:
	 *   rating: The rating, or null if it was skipped.
	 */
	private async answer(rating: Rating | null): Promise<void> {
		const { current, walk } = this;
		walk.answer(rating);
		this.guess = null;
		this.arrive();
		this.host.refresh();
		if (current) await this.saveAnswer(current, rating);
		if (walk.currentId === undefined) await this.finishComparisonStep();
	}

	/**
	 * Saves a result.
	 *
	 * Args:
	 *   note: The note.
	 *   rating: The rating, or null if it was skipped.
	 */
	private async saveAnswer(
		note: NoteLine,
		rating: Rating | null,
	): Promise<void> {
		const { data } = this.host;
		const { mode } = this.walk;
		if (rating) {
			await data.addAnswer({ id: note.id, mode, rating, at: Date.now() });
		}
		if (this.step) {
			await data.countTime(this.step);
			await data.updateComparison((it) => addProgress(it, note.note));
		}
	}

	/** Marks the comparison's walk as done, if this is one. */
	private async finishComparisonStep(): Promise<void> {
		const { step } = this;
		if (!step) return;
		const now = Date.now();
		await this.host.data.updateComparison((it) => finishStep(it, step, now));
	}

	/**
	 * Shows how the walk went.
	 *
	 * Args:
	 *   panel: Where to draw it.
	 */
	private renderSummary(panel: HTMLElement): void {
		panel.createEl('h3', { text: 'Walk finished' });
		panel.createEl('p', { text: this.walk.summarize() });
		const buttons = panel.createDiv({ cls: 'archipelago-buttons' });
		const { needPractice } = this.walk;
		if (this.step) {
			const next = (): void => this.host.openComparison();
			addButton(buttons, 'Back to the comparison', next, true);
		} else if (needPractice.length) {
			const count = needPractice.length;
			const again = count === 1 ? 'the other one' : `the other ${count}`;
			addButton(buttons, `Walk ${again} again`, () =>
				startWalk(this.host, this.walk.mode, needPractice),
			);
		}
		addButton(buttons, 'Done', () => this.host.browse());
	}
}
