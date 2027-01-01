/**
 * Reads and writes the map as an Obsidian Canvas file, so that it also opens
 * in plain Obsidian. Each note is a card on a square grid, seen from above,
 * and each island is a group. What Canvas has no place for, such as
 * landmarks, goes under an extra `archipelago` key.
 *
 * Cards can be moved or added in Canvas, so a card's position is the truth,
 * and anything missing is filled in. Everything else in the file, such as
 * text cards, arrows, and colors, is kept.
 */

import { applyChange, nameIsland } from './edits';
import {
	type Cell,
	cellKey,
	cellsWithin,
	neighborsOf,
	roundToCell,
} from './grid';
import { joinLandmark, COLORS, STRUCTURES } from './landmarks';
import {
	type Change,
	cellOf,
	type IslandLine,
	isIslandLine,
	type NoteLine,
	notesOn,
	type Realm,
	relativeTo,
	type SavedCell,
	toSaved,
} from './realm';

/** The size of a new card. Obsidian uses the same size for notes. */
const CARD = 400;
/** The distance between the middles of two cards. */
const STEP = 440;
/** The space between an island's cards and the edge of its group. */
const PADDING = 20;
/** How far to look for a free cell when two cards share one. */
const SEARCH_RADIUS = 12;

/** What was found in a canvas file. */
export interface ParsedFile {
	realm: Realm;
	/** The folder whose notes can be placed. `/` means the whole vault. */
	folder: string;
}

type Fields = Record<string, unknown>;

/** A card or group. Other fields are kept as they are. */
interface CanvasNode extends Fields {
	id: string;
	type: string;
	x: number;
	y: number;
	width: number;
	height: number;
}

/** A whole canvas file. */
interface Canvas extends Fields {
	nodes: unknown[];
	edges: unknown[];
}

/** Thrown when a file isn't a canvas, so that it is never overwritten. */
export class UnreadableRealmError extends Error {
	constructor() {
		super("This file isn't a canvas.");
		this.name = 'UnreadableRealmError';
	}
}

/**
 * Writes the text of a new map.
 *
 * Args:
 *   folder: The folder whose notes the map uses.
 *
 * Returns:
 *   The file's text.
 */
export function createRealmFile(folder: string): string {
	return writeCanvas({
		nodes: [],
		edges: [],
		archipelago: { folders: [folder] },
	});
}

/**
 * Checks for an object, rather than a list or a plain value.
 *
 * Args:
 *   value: The value to check.
 *
 * Returns:
 *   True if it has named fields.
 */
function isFields(value: unknown): value is Fields {
	return (
		typeof value === 'object' && value !== null && !Array.isArray(value)
	);
}

/**
 * Checks for a card or group with an ID, a type, and a place.
 *
 * Args:
 *   value: The value to check.
 *
 * Returns:
 *   True if it can be used.
 */
function isNode(value: unknown): value is CanvasNode {
	return (
		isFields(value) &&
		typeof value.id === 'string' &&
		typeof value.type === 'string' &&
		[value.x, value.y, value.width, value.height].every(Number.isFinite)
	);
}

/**
 * Checks for a pair of whole numbers.
 *
 * Args:
 *   value: The value to check.
 *
 * Returns:
 *   True for a value such as `[2, -1]`.
 */
function isSavedCell(value: unknown): value is SavedCell {
	return (
		Array.isArray(value) &&
		value.length === 2 &&
		value.every((part) => Number.isInteger(part))
	);
}

/**
 * Reads the plugin's own fields from a card, a group, or the file.
 *
 * Args:
 *   holder: What to read from.
 *
 * Returns:
 *   The fields, or an empty object if there are none.
 */
function ownFields(holder: Fields): Fields {
	return isFields(holder.archipelago) ? holder.archipelago : {};
}

/**
 * Reads a canvas file.
 *
 * Args:
 *   text: The file's text.
 *
 * Returns:
 *   Its contents.
 *
 * Raises:
 *   UnreadableRealmError: If it isn't a canvas.
 */
function readCanvas(text: string): Canvas {
	let value: unknown;
	try {
		value = JSON.parse(text);
	} catch {
		throw new UnreadableRealmError();
	}
	if (!isFields(value)) throw new UnreadableRealmError();
	const { nodes = [], edges = [] } = value;
	if (!Array.isArray(nodes) || !Array.isArray(edges)) {
		throw new UnreadableRealmError();
	}
	return { ...value, nodes, edges };
}

/**
 * Turns a canvas into text, laid out the way Obsidian does, with one card on
 * each line.
 *
 * Args:
 *   canvas: The canvas.
 *
 * Returns:
 *   The file's text.
 */
function writeCanvas(canvas: Canvas): string {
	const writeList = (items: unknown[]): string =>
		items.length
			? `[\n${items.map((item) => `\t\t${JSON.stringify(item)}`).join(',\n')}\n\t]`
			: '[]';
	const fields = Object.entries(canvas).map(([name, value]) => {
		const text = Array.isArray(value)
			? writeList(value)
			: JSON.stringify(value);
		return `\t${JSON.stringify(name)}:${text}`;
	});
	return `{\n${fields.join(',\n')}\n}`;
}

/**
 * Checks whether a canvas was made by this plugin.
 *
 * Args:
 *   text: The file's text.
 *
 * Returns:
 *   True if it holds a map.
 */
export function isRealmFile(text: string): boolean {
	try {
		return isFields(readCanvas(text).archipelago);
	} catch {
		return false;
	}
}

/**
 * Checks for a card that shows a whole note.
 *
 * Args:
 *   node: The card.
 *
 * Returns:
 *   True for Markdown files. Images and other files aren't landmarks.
 */
function isNoteCard(node: CanvasNode): node is CanvasNode & { file: string } {
	return (
		node.type === 'file' &&
		typeof node.file === 'string' &&
		/\.md$/i.test(node.file)
	);
}

/**
 * Finds the cell that holds the middle of a card.
 *
 * Args:
 *   node: The card, which can be any size and off the grid.
 *
 * Returns:
 *   The nearest cell.
 */
function cellOfCard({ x, y, width, height }: CanvasNode): Cell {
	return roundToCell(
		(x + (width - CARD) / 2) / STEP,
		(y + (height - CARD) / 2) / STEP,
	);
}

/**
 * Finds where a card goes to sit in the middle of a cell.
 *
 * Args:
 *   cell: The cell.
 *   size: The card's width and height.
 *
 * Returns:
 *   The position of its top left corner.
 */
function cardPosition(
	{ q, r }: Cell,
	{ width, height }: { width: number; height: number },
): { x: number; y: number } {
	return {
		x: q * STEP + (CARD - width) / 2,
		y: r * STEP + (CARD - height) / 2,
	};
}

/**
 * Gives every card its own cell. Cards that are exactly on the grid go first,
 * so a card dropped nearby in Canvas can't push a settled one away.
 *
 * Args:
 *   cards: The note cards.
 *
 * Returns:
 *   The cell for each card, by ID.
 */
function assignCells(cards: CanvasNode[]): Map<string, Cell> {
	const cells = new Map<string, Cell>();
	const taken = new Set<string>();
	const isSettled = (card: CanvasNode): boolean => {
		const { x, y } = cardPosition(cellOfCard(card), card);
		return card.x === x && card.y === y;
	};
	const ordered = [
		...cards.filter(isSettled),
		...cards.filter((card) => !isSettled(card)),
	];
	for (const card of ordered) {
		const wanted = cellOfCard(card);
		const free = cellsWithin(wanted, SEARCH_RADIUS).find(
			(cell) => !taken.has(cellKey(cell)),
		);
		const cell = free ?? wanted;
		taken.add(cellKey(cell));
		cells.set(card.id, cell);
	}
	return cells;
}

/**
 * Picks a landmark for a card that was added in Canvas. It is always the same
 * one, so it doesn't change before it is saved.
 *
 * Args:
 *   id: The card's ID.
 *
 * Returns:
 *   A landmark.
 */
function landmarkFor(id: string): string {
	let number = 0;
	for (const letter of id) {
		number = (number * 31 + letter.charCodeAt(0)) % 1_000_003;
	}
	const structure = STRUCTURES[number % STRUCTURES.length] as NonNullable<
		(typeof STRUCTURES)[number]
	>;
	return joinLandmark(
		structure,
		COLORS[number % COLORS.length] ?? COLORS[0],
	);
}

/**
 * Reads the groups that are islands. Other groups are left alone.
 *
 * Args:
 *   nodes: Every card and group.
 *
 * Returns:
 *   The islands by ID.
 */
function readIslands(nodes: CanvasNode[]): Map<string, IslandLine> {
	const islands = new Map<string, IslandLine>();
	for (const node of nodes) {
		const { origin } = ownFields(node);
		if (node.type !== 'group' || !isSavedCell(origin)) continue;
		const name = typeof node.label === 'string' ? node.label : '';
		islands.set(node.id, {
			island: node.id,
			name: name || 'Island',
			at: origin,
		});
	}
	return islands;
}

/**
 * Turns a card into a placed note.
 *
 * Args:
 *   card: The card.
 *   island: The island it is on.
 *   cell: Where it stands.
 *
 * Returns:
 *   The note.
 */
function readNote(
	card: CanvasNode & { file: string },
	island: IslandLine,
	cell: Cell,
): NoteLine {
	const { landmark, why } = ownFields(card);
	return {
		id: card.id,
		note: card.file,
		on: island.island,
		at: relativeTo(island, cell),
		landmark: typeof landmark === 'string' ? landmark : landmarkFor(card.id),
		...(typeof why === 'string' && why ? { why } : {}),
	};
}

/**
 * Updates the island of cards that were dragged to another island in Canvas.
 * The plugin never puts two islands side by side, so a card with only
 * strangers beside it must have been moved.
 *
 * Args:
 *   cells: Where every card stands, by ID.
 *   homes: The island of each settled card, by cell key. This is changed.
 */
function rehomeCards(
	cells: ReadonlyMap<string, Cell>,
	homes: Map<string, string>,
): void {
	for (const cell of cells.values()) {
		const home = homes.get(cellKey(cell));
		if (home === undefined) continue;
		const beside = neighborsOf(cell).flatMap(
			(neighbor) => homes.get(cellKey(neighbor)) ?? [],
		);
		const [stranger] = beside;
		if (stranger === undefined || beside.includes(home)) continue;
		homes.set(cellKey(cell), stranger);
	}
}

/**
 * Finds an island for each card that doesn't name one: the island beside it,
 * or a new one.
 *
 * Args:
 *   waiting: The cards without an island.
 *   cells: Where every card stands, by ID.
 *   homes: The island of each settled card, by cell key. This is added to.
 *   islands: The islands by ID. This is added to.
 */
function adoptCards(
	waiting: CanvasNode[],
	cells: ReadonlyMap<string, Cell>,
	homes: Map<string, string>,
	islands: Map<string, IslandLine>,
): void {
	const left = new Set(waiting);
	const settle = (card: CanvasNode, islandId: string): void => {
		homes.set(cellKey(cells.get(card.id) as Cell), islandId);
		left.delete(card);
	};
	while (left.size) {
		let hasJoined = false;
		for (const card of left) {
			const beside = neighborsOf(cells.get(card.id) as Cell)
				.map((cell) => homes.get(cellKey(cell)))
				.find((islandId) => islandId !== undefined);
			if (beside === undefined) continue;
			settle(card, beside);
			hasJoined = true;
		}
		const [next] = left;
		if (hasJoined || !next) continue;
		const island = `${next.id}-island`;
		const name = nameIsland({ islands, notes: new Map() }, '');
		const at = toSaved(cells.get(next.id) as Cell);
		islands.set(island, { island, name, at });
		settle(next, island);
	}
}

/**
 * Reads the map from a canvas file.
 *
 * Args:
 *   text: The file's text.
 *
 * Returns:
 *   The map and its folder.
 *
 * Raises:
 *   UnreadableRealmError: If the file isn't a canvas.
 */
export function parseRealmFile(text: string): ParsedFile {
	const canvas = readCanvas(text);
	const nodes = canvas.nodes.filter(isNode);
	const cards = nodes.filter(isNoteCard);
	const cells = assignCells(cards);
	const islands = readIslands(nodes);
	const homes = new Map<string, string>();
	const waiting: CanvasNode[] = [];
	for (const card of cards) {
		const { island } = ownFields(card);
		if (typeof island === 'string' && islands.has(island)) {
			homes.set(cellKey(cells.get(card.id) as Cell), island);
		} else waiting.push(card);
	}
	rehomeCards(cells, homes);
	adoptCards(waiting, cells, homes, islands);
	const notes = new Map<string, NoteLine>();
	for (const card of cards) {
		const cell = cells.get(card.id) as Cell;
		const island = islands.get(homes.get(cellKey(cell)) ?? '');
		if (island) notes.set(card.id, readNote(card, island, cell));
	}
	for (const id of islands.keys()) {
		const isEmpty = ![...notes.values()].some(({ on }) => on === id);
		if (isEmpty) islands.delete(id);
	}
	return { realm: { islands, notes }, folder: readFolder(canvas) };
}

/**
 * Reads the map's folder.
 *
 * Args:
 *   canvas: The canvas.
 *
 * Returns:
 *   The first folder listed, or `/` if there isn't one.
 */
function readFolder(canvas: Canvas): string {
	const { folders } = ownFields(canvas);
	const first: unknown = Array.isArray(folders) ? folders[0] : undefined;
	return typeof first === 'string' && first ? first : '/';
}

/**
 * Writes a note's card, keeping its size, color, and anything else on it. The
 * card only moves if its cell changed.
 *
 * Args:
 *   old: The card in the file, if there is one.
 *   note: The note.
 *   cell: Where it stands now.
 *   oldCell: Where it stood in the file, if it was there.
 *
 * Returns:
 *   The new card.
 */
function writeCard(
	old: CanvasNode | undefined,
	note: NoteLine,
	cell: Cell,
	oldCell: Cell | undefined,
): CanvasNode {
	const size = old ?? { width: CARD, height: CARD };
	const hasMoved = !old || !oldCell || cellKey(cell) !== cellKey(oldCell);
	const { why: _, ...kept } = old ? ownFields(old) : {};
	return {
		...old,
		id: note.id,
		type: 'file',
		file: note.note,
		...(hasMoved ? cardPosition(cell, size) : { x: old.x, y: old.y }),
		width: size.width,
		height: size.height,
		archipelago: {
			...kept,
			island: note.on,
			landmark: note.landmark,
			...(note.why ? { why: note.why } : {}),
		},
	};
}

/**
 * Writes an island's group, sized to fit around its cards.
 *
 * Args:
 *   old: The group in the file, if there is one.
 *   island: The island.
 *   cards: Its cards.
 *
 * Returns:
 *   The new group.
 */
function writeGroup(
	old: CanvasNode | undefined,
	island: IslandLine,
	cards: CanvasNode[],
): CanvasNode {
	const left = Math.min(...cards.map(({ x }) => x)) - PADDING;
	const top = Math.min(...cards.map(({ y }) => y)) - PADDING;
	const right = Math.max(...cards.map(({ x, width }) => x + width));
	const bottom = Math.max(...cards.map(({ y, height }) => y + height));
	return {
		...old,
		id: island.island,
		type: 'group',
		label: island.name,
		x: left,
		y: top,
		width: right + PADDING - left,
		height: bottom + PADDING - top,
		archipelago: { ...(old ? ownFields(old) : {}), origin: island.at },
	};
}

/**
 * Lists the islands whose cards or group a change affects.
 *
 * Args:
 *   before: The map in the file.
 *   change: The change.
 *
 * Returns:
 *   Their IDs.
 */
function affectedIslands(before: Realm, change: Change): Set<string> {
	const ids = new Set<string>();
	for (const [id, line] of change) {
		const old = before.notes.get(id);
		if (old) ids.add(old.on);
		if (before.islands.has(id)) ids.add(id);
		if (line) ids.add(isIslandLine(line) ? line.island : line.on);
	}
	return ids;
}

/**
 * Applies a change to a canvas file. Cards on other islands, and everything
 * that isn't part of the map, stay as they are. Arrows to a removed note go
 * with it, as they do in Canvas.
 *
 * Args:
 *   text: The newest text of the file.
 *   change: The lines to add, replace, or remove.
 *
 * Returns:
 *   The new text.
 *
 * Raises:
 *   UnreadableRealmError: If the file isn't a canvas.
 */
export function editRealmFile(text: string, change: Change): string {
	const canvas = readCanvas(text);
	const { realm: before } = parseRealmFile(text);
	const after = applyChange(before, change);
	const old = new Map(canvas.nodes.filter(isNode).map((n) => [n.id, n]));
	const written = new Map<string, CanvasNode | null>();
	for (const [id, line] of change) if (!line) written.set(id, null);
	for (const id of affectedIslands(before, change)) {
		const island = after.islands.get(id);
		const cards = notesOn(after, id).map((note) => {
			const oldNote = before.notes.get(note.id);
			const oldCell = oldNote && cellOf(before, oldNote);
			return writeCard(old.get(note.id), note, cellOf(after, note), oldCell);
		});
		for (const card of cards) written.set(card.id, card);
		const isGone = !island || !cards.length;
		written.set(id, isGone ? null : writeGroup(old.get(id), island, cards));
	}
	return writeCanvas({
		...canvas,
		nodes: mergeNodes(canvas.nodes, written),
		edges: canvas.edges.filter((edge) => !isLoose(edge, written)),
	});
}

/**
 * Puts new versions of cards and groups into a canvas.
 *
 * Args:
 *   nodes: The cards and groups in the file.
 *   written: New versions by ID. `null` means removed.
 *
 * Returns:
 *   The new list. New groups go first, because Canvas draws them behind.
 */
function mergeNodes(
	nodes: unknown[],
	written: ReadonlyMap<string, CanvasNode | null>,
): unknown[] {
	const seen = new Set<string>();
	const kept = nodes.flatMap((node) => {
		if (!isNode(node)) return [node];
		seen.add(node.id);
		const replacement = written.get(node.id);
		if (replacement === undefined) return [node];
		return replacement ? [replacement] : [];
	});
	const added = [...written.values()].filter(
		(node): node is CanvasNode => node !== null && !seen.has(node.id),
	);
	return [
		...added.filter(({ type }) => type === 'group'),
		...kept,
		...added.filter(({ type }) => type !== 'group'),
	];
}

/**
 * Checks whether an arrow starts or ends at something that was removed.
 *
 * Args:
 *   edge: The arrow.
 *   written: New versions of cards by ID. `null` means removed.
 *
 * Returns:
 *   True if the arrow should go too.
 */
function isLoose(
	edge: unknown,
	written: ReadonlyMap<string, CanvasNode | null>,
): boolean {
	if (!isFields(edge)) return false;
	return [edge.fromNode, edge.toNode].some(
		(id) => typeof id === 'string' && written.get(id) === null,
	);
}

/**
 * Changes which folder a map uses.
 *
 * Args:
 *   text: The newest text of the file.
 *   folder: The folder's path.
 *
 * Returns:
 *   The new text.
 *
 * Raises:
 *   UnreadableRealmError: If the file isn't a canvas.
 */
export function setFolder(text: string, folder: string): string {
	const canvas = readCanvas(text);
	return writeCanvas({
		...canvas,
		archipelago: { ...ownFields(canvas), folders: [folder] },
	});
}
