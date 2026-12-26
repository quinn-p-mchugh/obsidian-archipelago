/** Opens the preview and works the map the way a person would. */

import { resolve } from 'node:path';
import process from 'node:process';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const PAGE = pathToFileURL(resolve('.test-build/preview/index.html')).href;

/**
 * Starts a browser. Set CHROMIUM_PATH to use one that is already installed.
 *
 * Returns:
 *   The browser.
 */
export function launchBrowser() {
	return chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
}

/**
 * Opens the plugin with made-up notes, and collects any page errors.
 *
 * Args:
 *   browser: The browser.
 *   options: Playwright's page options, such as `viewport` and `hasTouch`.
 *   query: Text to add to the address, such as `?dark`.
 *
 * Returns:
 *   The page, with an `errors` list.
 */
export async function openPreview(browser, options = {}, query = '') {
	const context = await browser.newContext({
		viewport: { width: 1200, height: 800 },
		reducedMotion: 'reduce',
		...options,
	});
	const page = await context.newPage();
	page.setDefaultTimeout(5000);
	page.errors = [];
	page.on('pageerror', (error) => page.errors.push(error.message));
	await page.goto(PAGE + query);
	await page.waitForFunction(() => window.view?.map);
	return page;
}

/**
 * Finds a button by its words.
 *
 * Args:
 *   page: The page.
 *   name: The label, or a pattern that matches it.
 *
 * Returns:
 *   A locator.
 */
export function button(page, name) {
	return page.getByRole('button', { name });
}

/**
 * Makes a realm from a folder.
 *
 * Args:
 *   page: The page.
 *   folder: The start of the folder's label.
 */
export async function createRealm(page, folder = /^Notes \(/) {
	await button(page, 'Choose a folder').click();
	await button(page, folder).click();
	await page.getByText('In your hand.').waitFor();
}

/**
 * Finds where a cell is in the window.
 *
 * Args:
 *   page: The page.
 *   q: The cell's east position.
 *   r: The cell's southeast position.
 *
 * Returns:
 *   The position of its middle.
 */
export function pointAt(page, q, r) {
	return page.evaluate(
		([column, row]) => {
			const box = document
				.querySelector('.archipelago-canvas')
				.getBoundingClientRect();
			const { x, y } = window.view.map.camera.toScreen({
				x: 192 * (column + row / 2),
				y: 111.26 * row,
			});
			return { x: box.left + x, y: box.top + y };
		},
		[q, r],
	);
}

/**
 * Waits for the map to match the space that the panel leaves.
 *
 * Args:
 *   page: The page.
 */
export function settle(page) {
	return page.evaluate(
		() =>
			new Promise((done) => {
				requestAnimationFrame(() => requestAnimationFrame(done));
			}),
	);
}

/**
 * Clicks cells in turn.
 *
 * Args:
 *   page: The page.
 *   cells: Pairs of positions.
 */
export async function clickCells(page, cells) {
	for (const [q, r] of cells) {
		const { x, y } = await pointAt(page, q, r);
		// Moving first keeps quick clicks from counting as a double-click.
		await page.mouse.click(x, y);
		await page.evaluate(() => {
			window.view.map.gestures.lastTapAt = 0;
		});
	}
}

/**
 * Reads the saved map.
 *
 * Args:
 *   page: The page.
 *
 * Returns:
 *   The parsed lines of the realm file: `islands` and `notes`.
 */
export async function readRealm(page) {
	const text = await page.evaluate(async () => {
		await window.plugin.store.whenSaved();
		const { realmPath } = window.plugin.data.current;
		return window.app.vault.getAbstractFileByPath(realmPath).text;
	});
	const lines = text
		.split('\n')
		.filter((line) => line.startsWith('{'))
		.map((line) => JSON.parse(line));
	return {
		islands: lines.filter((line) => line.island),
		notes: lines.filter((line) => line.id),
	};
}
