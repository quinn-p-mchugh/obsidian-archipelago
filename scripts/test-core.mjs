/** Compiles the unit tests with esbuild and runs them with Node. */

import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';
import esbuild from 'esbuild';
import { packsPlugin } from './packs.mjs';

const SOURCE = 'tests/core';
const OUTPUT = '.test-build/core';

const files = readdirSync(SOURCE).filter((name) => name.endsWith('.test.ts'));
await esbuild.build({
	entryPoints: files.map((name) => join(SOURCE, name)),
	bundle: true,
	plugins: [packsPlugin],
	format: 'esm',
	platform: 'node',
	outdir: OUTPUT,
	outExtension: { '.js': '.mjs' },
	sourcemap: 'inline',
});
const { status } = spawnSync(
	process.execPath,
	[
		'--enable-source-maps',
		'--test',
		...files.map((name) => join(OUTPUT, name.replace(/\.ts$/, '.mjs'))),
	],
	{ stdio: 'inherit' },
);
process.exit(status ?? 1);
