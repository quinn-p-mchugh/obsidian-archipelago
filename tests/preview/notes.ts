/** Made-up notes for the preview and its tests. */

const TOPICS: Readonly<Record<string, readonly string[]>> = {
	Garden: [
		'Why bees dance',
		'Composting in winter',
		'Tomatoes and basil',
		'Reading soil by hand',
		'When to prune roses',
		'Seeds worth saving',
		'Slugs and coffee grounds',
		'Rain barrels',
		'Mulch keeps roots cool',
		'Companion planting',
		'Frost dates',
		'Pollinator strips',
	],
	History: [
		'The first lighthouse',
		'How salt built cities',
		'Printing before Gutenberg',
		'The year without a summer',
		'Silk Road letters',
		'Canals and cholera',
		'Why clocks run clockwise',
		'Medieval guilds',
		'The library at Nineveh',
		'Longitude prize',
		'Roman concrete',
		'Postal pigeons',
	],
	People: [
		"Sam's favorite things",
		"Priya's advice on interviews",
		'Gift ideas for Lee',
		"Ana's bread recipe",
		'Questions to ask at dinner',
		"Marcus's reading list",
		'Names of the choir',
		'Birthdays in spring',
		"Jo's hiking tips",
		'What Noor taught me',
		'The neighbors on Fern Lane',
		"Theo's chess openings",
	],
	Ideas: [
		'Attention is a budget',
		'Small tools beat big ones',
		'Desire paths',
		'Defaults decide',
		'Friction can help',
		'Write to think',
		'Boredom is useful',
		'Maps are arguments',
		'Slow is smooth',
		'Good questions age well',
		'Constraints and play',
		'Strong opinions, loosely held',
		'The two-minute rule',
		'Practice in public',
	],
};

/**
 * Lists the notes.
 *
 * Returns:
 *   A path and text for each one.
 */
export function sampleNotes(): { path: string; text: string }[] {
	return Object.entries(TOPICS).flatMap(([topic, titles]) =>
		titles.map((title) => ({
			path: `Notes/${topic}/${title}.md`,
			text: `---\ntopic: ${topic}\n---\nThis made-up note is about ${title.toLowerCase()}. It has a claim worth remembering, and a reason to believe it.\n\nA second paragraph adds an example.`,
		})),
	);
}
