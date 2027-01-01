/** Landmarks that could be included with the plugin, for choosing from. */

import { GRASS, listModels, MEDIEVAL } from './models.mjs';

const KAYKIT = (pack, folder) => `${pack}/addons/${folder}/Assets/gltf`;
const HALLOWEEN = KAYKIT('kaykit-halloween-bits-1.0', 'kaykit_halloween_bits');
const SPACE = KAYKIT('kaykit-space-base-bits-1.0', 'kaykit_space_base_bits');
const CITY = KAYKIT('kaykit-city-builder-bits-1.0', 'kaykit_city_builder_bits');
const DUNGEON = KAYKIT(
	'kaykit-dungeon-remastered-1.0',
	'kaykit_dungeon_remastered',
);
const HOUSE = KAYKIT('tiny-treats-homely-house-1.0', 'tiny_treats_homely_house_set');
const PARK = KAYKIT('tiny-treats-pretty-park-1.0', 'tiny_treats_pretty_park_set');

/**
 * Each theme's ground colors, and the models that could be its landmarks.
 * Models are listed by folder, without the `.gltf` ending.
 */
const THEMES = {
	medieval: {
		ground: GRASS,
		models: {
			[`${MEDIEVAL}/buildings`]: [
				'yellow/building_archeryrange_yellow',
				'red/building_barracks_red',
				'blue/building_home_B_blue',
				'green/building_tower_B_green',
				'red/building_tower_catapult_red',
				'neutral/building_stage_B',
			],
		},
	},
	halloween: {
		ground: { top: 0x7f6f92, side: 0x4b3b57 },
		models: {
			[HALLOWEEN]: [
				'crypt',
				'shrine_candles',
				'arch_gate',
				'coffin_decorated',
				'grave_A',
				'grave_A_destroyed',
				'grave_B',
				'gravestone',
				'pumpkin_orange_jackolantern',
				'pumpkin_yellow_jackolantern',
				'post_skull',
				'post_lantern',
				'lantern_standing',
				'ribcage',
				'skull_candle',
				'candle_triple',
				'plaque_candles',
				'bench_decorated',
				'tree_dead_large',
				'tree_dead_large_decorated',
				'tree_pine_orange_large',
				'tree_pine_yellow_large',
			],
		},
	},
	space: {
		ground: { top: 0xd98a5b, side: 0x9c5638 },
		models: {
			[SPACE]: [
				'basemodule_A',
				'basemodule_B',
				'basemodule_C',
				'basemodule_D',
				'basemodule_E',
				'basemodule_garage',
				'cargodepot_A',
				'cargodepot_B',
				'cargodepot_C',
				'cargo_A_stacked',
				'containers_A',
				'containers_D',
				'drill_structure',
				'lander_A',
				'lander_B',
				'landingpad_large',
				'rocks_A',
				'rocks_B',
				'solarpanel',
				'spacetruck',
				'spacetruck_large',
				'structure_tall',
				'windturbine_tall',
			],
		},
	},
	city: {
		ground: { top: 0xb9bec4, side: 0x777d85 },
		models: {
			[CITY]: [
				'building_A_withoutBase',
				'building_B_withoutBase',
				'building_C_withoutBase',
				'building_D_withoutBase',
				'building_E_withoutBase',
				'building_F_withoutBase',
				'building_G_withoutBase',
				'building_H_withoutBase',
				'watertower',
				'car_taxi',
				'car_police',
				'car_hatchback',
				'dumpster',
				'firehydrant',
				'trafficlight_C',
			],
		},
	},
	cozy: {
		ground: { top: 0xa8d48a, side: 0xc99a6b },
		models: {
			[HOUSE]: ['house', 'mailbox', 'tree_large', 'bench_A'],
			[PARK]: [
				'fountain',
				'bench',
				'street_lantern',
				'tree_large',
				'bush_large',
				'hedge_corner',
				'flower_A',
				'bird',
			],
		},
	},
	dungeon: {
		ground: { top: 0x6f3330, side: 0xe8661c },
		models: {
			[DUNGEON]: [
				'pillar_decorated.gltf',
				'column.gltf',
				'chest_gold',
				'coin_stack_large.gltf',
				'banner_triple_red.gltf',
				'banner_shield_red.gltf',
				'wall_broken.gltf',
				'wall_gated.gltf',
				'wall_arched.gltf',
				'wall_doorway',
				'stairs_walled.gltf',
				'rubble_large.gltf',
				'sword_shield_gold.gltf',
				'torch_lit.gltf',
				'keg_decorated.gltf',
				'table_medium_tablecloth_decorated_B.gltf',
				'floor_tile_big_spikes',
				'barrel_large_decorated.gltf',
			],
		},
	},
};

/**
 * Lists every candidate to render. Names start with the theme. Each theme also
 * has a tile, and medieval includes the landmarks the plugin already has.
 *
 * Returns:
 *   Pictures in the form that render.html takes.
 */
export function listCandidates() {
	const added = Object.entries(THEMES).flatMap(([theme, { ground, models }]) => [
		{ name: `${theme}-tile`, ground },
		...Object.entries(models).flatMap(([folder, files]) =>
			files.map((file) => ({
				name: `${theme}-${folder === PARK ? 'park_' : ''}${file.split('/').at(-1).split('.')[0]}`,
				path: `${folder}/${file}${folder === DUNGEON ? '.glb' : '.gltf'}`,
				turn: -45,
			})),
		),
	]);
	const current = listModels()
		.filter(({ name }) => name !== 'tile')
		.filter(({ name }) => !/-(blue|green|yellow)$/.test(name))
		.map((model) => ({ ...model, name: `medieval-${model.name}` }));
	return [...current, ...added];
}
