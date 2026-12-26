/** Which models become images, and how each one is turned and sized. */

const COLORS = ['blue', 'green', 'red', 'yellow'];
const DEFAULT_TURN = -25;

/** Buildings that KayKit supplies in four roof colors: [model, scale, lift]. */
const BUILDINGS = {
	castle: ['castle', 0.57],
	chapel: ['church', 1.15],
	cottage: ['home_A', 1.35],
	forge: ['blacksmith', 1.1],
	inn: ['tavern', 1.15],
	lookout: ['tower_A', 0.9],
	lumberyard: ['lumbermill', 1.1],
	market: ['market', 1],
	mine: ['mine', 0.95],
	watermill: ['watermill', 0.98, 0.3],
	well: ['well', 1.7],
	windmill: ['windmill', 1.15],
};

/** Landmarks that come in one color: [path, scale]. */
const SINGLES = {
	boulders: ['decoration/nature/rock_single_E', 2.8],
	field: ['buildings/neutral/building_grain', 0.92],
	grove: ['decoration/nature/trees_B_large', 0.85],
	hills: ['decoration/nature/hills_A', 0.92],
	logs: ['decoration/props/resource_lumber', 2],
	mountain: ['decoration/nature/mountain_B_grass_trees', 0.78],
	oak: ['decoration/nature/tree_single_B', 1.5],
	pavilion: ['decoration/props/tent', 2],
	peak: ['decoration/nature/mountain_A', 0.88],
	pines: ['decoration/nature/trees_A_large', 0.9],
	ruin: ['buildings/neutral/building_destroyed', 1.1],
	scaffolding: ['buildings/neutral/building_scaffolding', 0.9],
	woods: ['decoration/nature/hills_B_trees', 0.9],
};

/**
 * Lists every image to render.
 *
 * Returns:
 *   Objects with `name`, `path`, `turn`, `scale`, `lift`, and `isTile`.
 */
export function listModels() {
	const buildings = Object.entries(BUILDINGS).flatMap(([name, [model, scale, lift = 0]]) =>
		COLORS.map((color) => ({
			name: `${name}-${color}`,
			path: `buildings/${color}/building_${model}_${color}.gltf`,
			turn: DEFAULT_TURN,
			scale,
			lift,
			isTile: false,
		})),
	);
	const singles = Object.entries(SINGLES).map(([name, [path, scale]]) => ({
		name,
		path: `${path}.gltf`,
		turn: DEFAULT_TURN,
		scale,
		isTile: false,
	}));
	const tile = {
		name: 'tile',
		path: 'tiles/base/hex_grass.gltf',
		turn: 0,
		scale: 1,
		isTile: true,
	};
	return [...buildings, ...singles, tile];
}
