/**
 * Runs the real plugin in a browser, with a small stand-in for Obsidian and
 * made-up notes. Nothing is saved.
 *
 * Usage: node scripts/preview.mjs build | serve
 */

import { cp, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import process from 'node:process';
import esbuild from 'esbuild';
import { packsPlugin } from './packs.mjs';

const OUTPUT = '.test-build/preview';

await mkdir(OUTPUT, { recursive: true });
await cp('tests/preview/index.html', `${OUTPUT}/index.html`);
await cp('styles.css', `${OUTPUT}/styles.css`);
const context = await esbuild.context({
	entryPoints: ['tests/preview/preview.ts'],
	bundle: true,
	outfile: `${OUTPUT}/preview.js`,
	plugins: [packsPlugin],
	alias: { obsidian: resolve('tests/preview/fakeObsidian.ts') },
});
await context.rebuild();
if (process.argv[2] === 'serve') {
	const { port } = await context.serve({ servedir: OUTPUT });
	console.log(`Open http://localhost:${port}`);
} else {
	await context.dispose();
}
