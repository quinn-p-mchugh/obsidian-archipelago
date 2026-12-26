/**
 * Reads and writes the realm file: a Markdown file with one JSON object per
 * line inside an `archipelago` code block. Only affected lines are rewritten,
 * and lines that can't be read are kept as they are.
 */

import {
	type Change,
	isIslandLine,
	type IslandLine,
	type Line,
	lineId,
	type NoteLine,
	type Realm,
} from './realm';

/** What was found in a realm file. */
export interface ParsedFile {
	realm: Realm;
	/** Lines that couldn't be used, numbered from the top of the file. */
	badLines: number[];
}

const BLOCK_START = /^```archipelago\s*$/;
const BLOCK_END = /^```\s*$/;

/** Thrown when a file has no map in it, so that it is never overwritten. */
export class UnreadableRealmError extends Error {
	constructor() {
		super('This file has no Archipelago map in it.');
		this.name = 'UnreadableRealmError';
	}
}

/**
 * Writes the text of a new realm file.
 *
 * Args:
 *   folder: The folder whose notes the realm uses.
 *
 * Returns:
 *   The file's text.
 */
export function createRealmFile(folder: string): string {
	return [
		'---',
		'archipelago: realm',
		`folders: ${JSON.stringify([folder])}`,
		'---',
		'This file holds your Archipelago map. Deleting it deletes the map, but not your notes.',
		'',
		'```archipelago',
		'```',
		'',
	].join('\n');
}

/**
 * Finds the map inside a realm file.
 *
 * Args:
 *   lines: The file, split into lines.
 *
 * Returns:
 *   The positions of the opening and closing fences.
 *
 * Raises:
 *   UnreadableRealmError: If there is no complete map.
 */
function findBlock(lines: string[]): { start: number; end: number } {
	const start = lines.findIndex((line) => BLOCK_START.test(line));
	const end = lines.findIndex(
		(line, index) => index > start && BLOCK_END.test(line),
	);
	if (start === -1 || end === -1) throw new UnreadableRealmError();
	return { start, end };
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
function isSavedCell(value: unknown): boolean {
	return (
		Array.isArray(value) &&
		value.length === 2 &&
		value.every((part) => Number.isInteger(part))
	);
}

/**
 * Checks that an object has text in every named field.
 *
 * Args:
 *   value: The object to check.
 *   fields: The names of the fields.
 *
 * Returns:
 *   True if all of them are text.
 */
function hasText(value: Record<string, unknown>, fields: string[]): boolean {
	return fields.every((field) => typeof value[field] === 'string');
}

/**
 * Reads one line of the map.
 *
 * Args:
 *   text: The line.
 *
 * Returns:
 *   The island or note, or null if the line isn't either one.
 */
export function parseLine(text: string): Line | null {
	let value: unknown;
	try {
		value = JSON.parse(text);
	} catch {
		return null;
	}
	if (typeof value !== 'object' || value === null) return null;
	const fields = value as Record<string, unknown>;
	if (!isSavedCell(fields.at)) return null;
	if (hasText(fields, ['island', 'name'])) {
		return fields as unknown as IslandLine;
	}
	if (hasText(fields, ['id', 'note', 'on', 'landmark'])) {
		return fields as unknown as NoteLine;
	}
	return null;
}

/**
 * Reads a realm file. A note whose island is missing counts as a bad line.
 *
 * Args:
 *   text: The file's text.
 *
 * Returns:
 *   The realm, and which lines couldn't be used.
 *
 * Raises:
 *   UnreadableRealmError: If there is no map in the file.
 */
export function parseRealmFile(text: string): ParsedFile {
	const lines = text.split(/\r?\n/);
	const { start, end } = findBlock(lines);
	const islands = new Map<string, IslandLine>();
	const notes = new Map<string, NoteLine>();
	const noteLines = new Map<string, number>();
	const badLines: number[] = [];
	for (let index = start + 1; index < end; index++) {
		const content = lines[index] ?? '';
		if (!content.trim()) continue;
		const line = parseLine(content);
		if (!line) badLines.push(index + 1);
		else if (isIslandLine(line)) islands.set(line.island, line);
		else {
			notes.set(line.id, line);
			noteLines.set(line.id, index + 1);
		}
	}
	for (const note of [...notes.values()]) {
		if (islands.has(note.on)) continue;
		notes.delete(note.id);
		badLines.push(noteLines.get(note.id) ?? 0);
	}
	return { realm: { islands, notes }, badLines };
}

/**
 * Applies a change to a realm file, touching only the lines it names.
 *
 * Args:
 *   text: The newest text of the file.
 *   change: The lines to add, replace, or remove.
 *
 * Returns:
 *   The new text.
 *
 * Raises:
 *   UnreadableRealmError: If there is no map in the file.
 */
export function editRealmFile(text: string, change: Change): string {
	const newline = text.includes('\r\n') ? '\r\n' : '\n';
	const lines = text.split(/\r?\n/);
	const { start, end } = findBlock(lines);
	const written = new Set<string>();
	const body: string[] = [];
	for (const content of lines.slice(start + 1, end)) {
		const line = parseLine(content);
		const id = line ? lineId(line) : null;
		if (id === null || !change.has(id)) {
			body.push(content);
			continue;
		}
		const replacement = change.get(id);
		if (replacement && !written.has(id)) {
			body.push(JSON.stringify(replacement));
		}
		written.add(id);
	}
	for (const [id, line] of change) {
		if (line && !written.has(id)) body.push(JSON.stringify(line));
	}
	return [...lines.slice(0, start + 1), ...body, ...lines.slice(end)].join(
		newline,
	);
}
