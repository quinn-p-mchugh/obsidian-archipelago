/** Starts the plugin with made-up notes. Add `?dark` for dark mode. */

import { installDomHelpers } from './domHelpers';

installDomHelpers();

/** Loads the plugin after the page helpers are ready. */
async function start(): Promise<void> {
	const { App } = await import('./fakeObsidian');
	const { sampleNotes } = await import('./notes');
	const { default: ArchipelagoPlugin } = await import('../../src/main');
	const isDark = window.location.search.includes('dark');
	document.body.classList.add(isDark ? 'theme-dark' : 'theme-light');
	const app = new App();
	for (const { path, text } of sampleNotes()) {
		await app.vault.create(path, text);
	}
	const Loaded = ArchipelagoPlugin as unknown as new (
		app: unknown,
	) => InstanceType<typeof ArchipelagoPlugin>;
	const plugin = new Loaded(app);
	await plugin.onload();
	const leaf = app.workspace.getLeaf();
	await leaf.setViewState({ type: 'archipelago-map' });
	Object.assign(window, { app, plugin, view: leaf.view });
}

void start();
