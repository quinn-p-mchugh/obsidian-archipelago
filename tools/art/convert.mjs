/**
 * Turns a folder of 3D models into pictures, or draws a ground tile.
 *
 * Usage:
 *   node convert.mjs <folder of models> <folder for the pictures>
 *   node convert.mjs --tile 8fbf5a,a9784c <folder for the picture>
 *
 * Options:
 *   --turn <degrees>  Which way the models face. The default is -45.
 */
import { createServer } from 'node:http';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';

const HERE = dirname(fileURLToPath(import.meta.url));
const MIME = {
	'.html': 'text/html',
	'.js': 'text/javascript',
	'.png': 'image/png',
};

/**
 * Serves the page, three.js, and the models to the browser.
 *
 * Args:
 *   models: Absolute path of the folder that holds the models.
 *
 * Returns:
 *   The listening server.
 */
async function startServer(models) {
	const roots = { models, three: join(HERE, 'node_modules/three'), page: HERE };
	const server = createServer(async (request, response) => {
		const [, root, ...rest] = decodeURIComponent(request.url).split('/');
		const path = normalize(join(roots[root] ?? HERE, ...rest));
		try {
			const body = await readFile(path);
			const type = MIME[extname(path)] ?? 'application/octet-stream';
			response.setHeader('Content-Type', type);
			response.end(body);
		} catch {
			response.writeHead(404).end();
		}
	});
	await new Promise((ready) => server.listen(0, '127.0.0.1', ready));
	return server;
}

/**
 * Lists the models in a folder and the folders inside it.
 *
 * Args:
 *   folder: The folder.
 *
 * Returns:
 *   Each model's path inside the folder.
 */
async function listModels(folder) {
	const paths = await readdir(folder, { recursive: true });
	return paths
		.filter((path) => /\.(gltf|glb)$/i.test(path))
		.map((path) => path.replaceAll('\\', '/'))
		.sort();
}

/**
 * Saves one picture.
 *
 * Args:
 *   path: Where to save it, without the ending.
 *   dataUrl: The picture as a data URL.
 */
async function savePicture(path, dataUrl) {
	await mkdir(dirname(path), { recursive: true });
	await writeFile(`${path}.webp`, Buffer.from(dataUrl.split(',')[1], 'base64'));
}

/** Reads the options, then draws every picture. */
async function main() {
	const { values, positionals } = parseArgs({
		allowPositionals: true,
		options: {
			tile: { type: 'string' },
			turn: { type: 'string', default: '-45' },
		},
	});
	const output = positionals.at(-1);
	if (positionals.length !== (values.tile ? 1 : 2)) {
		throw new Error('Pass the folder of models, then one for the pictures.');
	}
	const models = resolve(positionals[0]);
	const server = await startServer(models);
	const browser = await chromium.launch({
		executablePath: process.env.CHROMIUM_PATH,
		args: ['--use-gl=angle', '--use-angle=swiftshader'],
	});
	try {
		const page = await browser.newPage();
		const { port } = server.address();
		await page.goto(`http://127.0.0.1:${port}/page/convert.html`);
		await page.waitForFunction(() => window.drawModel);
		if (values.tile) {
			const [top, side] = values.tile.split(',').map((color) => `#${color}`);
			const picture = await page.evaluate(
				(colors) => window.drawTile(colors),
				{ top, side },
			);
			await savePicture(join(output, 'tile'), picture);
			return;
		}
		for (const path of await listModels(models)) {
			const input = {
				path: path.split('/').map(encodeURIComponent).join('/'),
				turn: Number(values.turn),
			};
			try {
				const picture = await page.evaluate(
					(model) => window.drawModel(model),
					input,
				);
				// Some packs end names with .gltf.glb.
				const name = path.replace(/(\.(gltf|glb))+$/i, '');
				await savePicture(join(output, name), picture);
			} catch (error) {
				console.error(`Skipped ${path}: ${error.message.split('\n')[0]}`);
			}
		}
	} finally {
		await browser.close();
		server.close();
	}
}

await main();
