/**
 * Renders KayKit's 3D models into flat, transparent images.
 *
 * Usage: node render.mjs <path to the pack's gltf folder> [--sheet]
 *
 * Every image shares one camera, light, and scale, so any landmark fits any
 * tile. `anchor` in the output is where the middle of the tile's top falls.
 */
import { createServer } from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { listModels } from './models.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUTPUT = resolve(HERE, '../../assets/art');
const MIME = {
	'.html': 'text/html',
	'.js': 'text/javascript',
	'.png': 'image/png',
};

/**
 * Serves the page, three.js, and the models to the browser.
 *
 * Args:
 *   pack: Absolute path of the folder that holds the models.
 *
 * Returns:
 *   The listening server.
 */
async function startServer(pack) {
	const roots = { pack, three: join(HERE, 'node_modules/three'), page: HERE };
	const server = createServer(async (request, response) => {
		const [, root, ...rest] = decodeURI(request.url).split('/');
		const path = normalize(join(roots[root] ?? HERE, ...rest));
		try {
			const body = await readFile(path);
			response.setHeader(
				'Content-Type',
				MIME[extname(path)] ?? 'application/octet-stream',
			);
			response.end(body);
		} catch {
			response.writeHead(404).end();
		}
	});
	await new Promise((ready) => server.listen(0, '127.0.0.1', ready));
	return server;
}

/**
 * Saves one rendered image.
 *
 * Args:
 *   name: File name without its extension.
 *   dataUrl: The image as a data URL.
 */
async function saveImage(name, dataUrl) {
	const bytes = Buffer.from(dataUrl.split(',')[1], 'base64');
	await writeFile(join(OUTPUT, `${name}.webp`), bytes);
}

/** Renders every model in models.mjs and writes the images. */
async function main() {
	const pack = process.argv[2];
	if (!pack) throw new Error('Pass the path to the pack\'s gltf folder.');
	const server = await startServer(resolve(pack));
	const browser = await chromium.launch({
		executablePath: process.env.CHROMIUM_PATH,
		args: ['--use-gl=angle', '--use-angle=swiftshader'],
	});
	try {
		const page = await browser.newPage();
		page.on('pageerror', (error) => console.error(error));
		await page.goto(
			`http://127.0.0.1:${server.address().port}/page/render.html`,
		);
		await page.waitForFunction(() => window.renderModel);
		await mkdir(OUTPUT, { recursive: true });
		for (const model of listModels()) {
			const image = await page.evaluate(
				(input) => window.renderModel(input),
				model,
			);
			await saveImage(model.name, image);
		}
	} finally {
		await browser.close();
		server.close();
	}
}

await main();
