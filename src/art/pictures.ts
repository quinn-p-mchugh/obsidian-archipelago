/**
 * Every picture in the plugin, packed into main.js by esbuild. Obsidian
 * doesn't install separate image files.
 */

import boulders from '../../assets/art/boulders.webp';
import castleBlue from '../../assets/art/castle-blue.webp';
import castleGreen from '../../assets/art/castle-green.webp';
import castleRed from '../../assets/art/castle-red.webp';
import castleYellow from '../../assets/art/castle-yellow.webp';
import chapelBlue from '../../assets/art/chapel-blue.webp';
import chapelGreen from '../../assets/art/chapel-green.webp';
import chapelRed from '../../assets/art/chapel-red.webp';
import chapelYellow from '../../assets/art/chapel-yellow.webp';
import cottageBlue from '../../assets/art/cottage-blue.webp';
import cottageGreen from '../../assets/art/cottage-green.webp';
import cottageRed from '../../assets/art/cottage-red.webp';
import cottageYellow from '../../assets/art/cottage-yellow.webp';
import field from '../../assets/art/field.webp';
import forgeBlue from '../../assets/art/forge-blue.webp';
import forgeGreen from '../../assets/art/forge-green.webp';
import forgeRed from '../../assets/art/forge-red.webp';
import forgeYellow from '../../assets/art/forge-yellow.webp';
import grove from '../../assets/art/grove.webp';
import hills from '../../assets/art/hills.webp';
import innBlue from '../../assets/art/inn-blue.webp';
import innGreen from '../../assets/art/inn-green.webp';
import innRed from '../../assets/art/inn-red.webp';
import innYellow from '../../assets/art/inn-yellow.webp';
import logs from '../../assets/art/logs.webp';
import lookoutBlue from '../../assets/art/lookout-blue.webp';
import lookoutGreen from '../../assets/art/lookout-green.webp';
import lookoutRed from '../../assets/art/lookout-red.webp';
import lookoutYellow from '../../assets/art/lookout-yellow.webp';
import lumberyardBlue from '../../assets/art/lumberyard-blue.webp';
import lumberyardGreen from '../../assets/art/lumberyard-green.webp';
import lumberyardRed from '../../assets/art/lumberyard-red.webp';
import lumberyardYellow from '../../assets/art/lumberyard-yellow.webp';
import marketBlue from '../../assets/art/market-blue.webp';
import marketGreen from '../../assets/art/market-green.webp';
import marketRed from '../../assets/art/market-red.webp';
import marketYellow from '../../assets/art/market-yellow.webp';
import mineBlue from '../../assets/art/mine-blue.webp';
import mineGreen from '../../assets/art/mine-green.webp';
import mineRed from '../../assets/art/mine-red.webp';
import mineYellow from '../../assets/art/mine-yellow.webp';
import mountain from '../../assets/art/mountain.webp';
import oak from '../../assets/art/oak.webp';
import pavilion from '../../assets/art/pavilion.webp';
import peak from '../../assets/art/peak.webp';
import pines from '../../assets/art/pines.webp';
import ruin from '../../assets/art/ruin.webp';
import scaffolding from '../../assets/art/scaffolding.webp';
import tile from '../../assets/art/tile.webp';
import watermillBlue from '../../assets/art/watermill-blue.webp';
import watermillGreen from '../../assets/art/watermill-green.webp';
import watermillRed from '../../assets/art/watermill-red.webp';
import watermillYellow from '../../assets/art/watermill-yellow.webp';
import wellBlue from '../../assets/art/well-blue.webp';
import wellGreen from '../../assets/art/well-green.webp';
import wellRed from '../../assets/art/well-red.webp';
import wellYellow from '../../assets/art/well-yellow.webp';
import windmillBlue from '../../assets/art/windmill-blue.webp';
import windmillGreen from '../../assets/art/windmill-green.webp';
import windmillRed from '../../assets/art/windmill-red.webp';
import windmillYellow from '../../assets/art/windmill-yellow.webp';
import woods from '../../assets/art/woods.webp';

/** Pictures by name. Landmarks use their saved form, such as `cottage/red`. */
export const PICTURES: Readonly<Record<string, string>> = {
	boulders,
	'castle/blue': castleBlue,
	'castle/green': castleGreen,
	'castle/red': castleRed,
	'castle/yellow': castleYellow,
	'chapel/blue': chapelBlue,
	'chapel/green': chapelGreen,
	'chapel/red': chapelRed,
	'chapel/yellow': chapelYellow,
	'cottage/blue': cottageBlue,
	'cottage/green': cottageGreen,
	'cottage/red': cottageRed,
	'cottage/yellow': cottageYellow,
	field,
	'forge/blue': forgeBlue,
	'forge/green': forgeGreen,
	'forge/red': forgeRed,
	'forge/yellow': forgeYellow,
	grove,
	hills,
	'inn/blue': innBlue,
	'inn/green': innGreen,
	'inn/red': innRed,
	'inn/yellow': innYellow,
	logs,
	'lookout/blue': lookoutBlue,
	'lookout/green': lookoutGreen,
	'lookout/red': lookoutRed,
	'lookout/yellow': lookoutYellow,
	'lumberyard/blue': lumberyardBlue,
	'lumberyard/green': lumberyardGreen,
	'lumberyard/red': lumberyardRed,
	'lumberyard/yellow': lumberyardYellow,
	'market/blue': marketBlue,
	'market/green': marketGreen,
	'market/red': marketRed,
	'market/yellow': marketYellow,
	'mine/blue': mineBlue,
	'mine/green': mineGreen,
	'mine/red': mineRed,
	'mine/yellow': mineYellow,
	mountain,
	oak,
	pavilion,
	peak,
	pines,
	ruin,
	scaffolding,
	tile,
	'watermill/blue': watermillBlue,
	'watermill/green': watermillGreen,
	'watermill/red': watermillRed,
	'watermill/yellow': watermillYellow,
	'well/blue': wellBlue,
	'well/green': wellGreen,
	'well/red': wellRed,
	'well/yellow': wellYellow,
	'windmill/blue': windmillBlue,
	'windmill/green': windmillGreen,
	'windmill/red': windmillRed,
	'windmill/yellow': windmillYellow,
	woods,
};
