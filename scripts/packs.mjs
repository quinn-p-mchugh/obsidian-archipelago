/**
 * Puts the included art into the plugin, and writes CREDITS.md.
 *
 * Every folder in `art/` is a pack, and every picture in it is a landmark,
 * named after its file. So to add a landmark, add a picture and build again.
 */

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';

const ART = 'art';
const TYPES = { '.webp': 'image/webp', '.png': 'image/png' };
const CREDIT_FIELDS = [
	'title',
	'link',
	'creator',
	'creatorLink',
	'license',
	'licenseLink',
	'changes',
];

/**
 * Reads a picture as a data URL.
 *
 * Args:
 *   path: The picture's path.
 *
 * Returns:
 *   The data URL.
 */
function readPicture(path) {
	const data = readFileSync(path).toString('base64');
	return `data:${TYPES[extname(path)]};base64,${data}`;
}

/**
 * Reads a pack's details, and refuses a pack that doesn't credit its creator.
 *
 * Args:
 *   folder: The pack's folder name.
 *
 * Returns:
 *   Its `name` and `credits`.
 */
function readDetails(folder) {
	const path = join(ART, folder, 'pack.json');
	const details = JSON.parse(readFileSync(path, 'utf8'));
	if (!details.credits?.length) throw new Error(`${path} has no credits.`);
	for (const credit of details.credits) {
		const missing = CREDIT_FIELDS.filter((field) => !credit[field]);
		if (missing.length) {
			throw new Error(`${path} needs: ${missing.join(', ')}.`);
		}
	}
	return details;
}

/**
 * Reads every included pack.
 *
 * Returns:
 *   The packs by name, in the form of `Pack` in src/core/landmarks.ts.
 */
export function readPacks() {
	const folders = readdirSync(ART, { withFileTypes: true })
		.filter((entry) => entry.isDirectory())
		.map(({ name }) => name)
		.sort();
	return folders.map((folder) => {
		const pictures = readdirSync(join(ART, folder))
			.filter((file) => TYPES[extname(file)])
			.sort()
			.map((file) => {
				const name = file.slice(0, -extname(file).length);
				const source = readPicture(join(ART, folder, file));
				return { id: `${folder}/${name}`, name, source };
			});
		const isTile = ({ name }) => name === 'tile';
		return {
			id: folder,
			...readDetails(folder),
			pictures: pictures.filter((picture) => !isTile(picture)),
			tile: pictures.find(isTile) ?? null,
		};
	});
}

/**
 * Writes CREDITS.md from the details of each pack.
 *
 * Args:
 *   packs: The included packs.
 */
function writeCredits(packs) {
	const sections = packs.flatMap(({ id, name, pictures, credits }) => [
		`## ${name}`,
		`${pictures.length} landmarks, in \`art/${id}/\`.`,
		...credits.map((credit) => {
			const support = credit.supportLink
				? ` [Support ${credit.creator}](${credit.supportLink}).`
				: '';
			return `- **[${credit.title}](${credit.link})** by [${credit.creator}](${credit.creatorLink}). License: [${credit.license}](${credit.licenseLink}). ${credit.changes}${support}`;
		}),
	]);
	const text = [
		'<!-- The build writes this file from art/*/pack.json. Edit those instead. -->',
		'# Art credits',
		"Archipelago's landmarks exist because these artists gave their work away. Their licenses don't ask for credit. They deserve it anyway.",
		'If you like a pack, visit its page, leave a rating, or support its creator. The creators are not involved with this plugin.',
		...sections,
		"Each pack's own license file is in its folder.",
	].join('\n\n');
	writeFileSync('CREDITS.md', `${text}\n`);
}

/** Lets the plugin's code import the packs from `archipelago:packs`. */
export const packsPlugin = {
	name: 'packs',
	setup(build) {
		build.onResolve({ filter: /^archipelago:packs$/ }, ({ path }) => ({
			path,
			namespace: 'packs',
		}));
		build.onLoad({ filter: /.*/, namespace: 'packs' }, () => {
			const packs = readPacks();
			writeCredits(packs);
			const ruin = readPicture(join(ART, 'ruin.webp'));
			return {
				contents: `export const INCLUDED = ${JSON.stringify(packs)};
export const RUIN_SOURCE = ${JSON.stringify(ruin)};`,
				watchDirs: packs.map(({ id }) => resolve(ART, id)),
			};
		});
	},
};
