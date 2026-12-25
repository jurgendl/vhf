import {parseStation, splitStations} from './foodStats.ts'
import type {ResourceTiers} from './resourceTiers.ts'
import {cauldronUpgrades, stationInfo} from './stationInfo.ts'

// Shared by the app (foodData.ts) and the export script (scripts/vhdata-csv2json.cts, which loads this file with Node).

/** What a food needs to be made. */
export interface FoodNeeds {
	/** Only for the warnings. */
	name: string
	/** The food's `stations` text, e.g. "cauldron lvl 2 & serving tray". */
	stations: string | undefined
	/** The names of its resources. */
	resources: readonly string[]
}

/** The tier of a station: that of its biome, but a "cauldron lvl N" also needs the upgrades for levels 2 to N. `undefined` for an unknown station. */
function stationTier(station: string, tiers: readonly string[]): number | undefined {
	const {name, level} = parseStation(station)
	const info = stationInfo[name]
	if (!info) return undefined
	const biomes = [info.biome]
	for (let upgrade = 2; upgrade <= level; upgrade++) {
		const upgradeBiome = cauldronUpgrades[upgrade]?.biome
		if (upgradeBiome) biomes.push(upgradeBiome)
	}
	// 0 for a biome that isn't in `tiers`.
	const tier = Math.max(...biomes.map((biome) => tiers.indexOf(biome.toLowerCase()) + 1))
	return tier > 0 ? tier : undefined
}

/**
 * The tier of a food: the highest tier among its resources (the position of their group in `resourceTiers`) and its
 * stations (the position of their biome in `tiers`), i.e. the biome you must have reached to gather and cook it.
 * "gather" is no station. Warns about a resource or station that has no tier and leaves it out;
 * `undefined` when none of them has one.
 */
export function foodTier(food: FoodNeeds, tiers: readonly string[], resourceTiers: ResourceTiers): number | undefined {
	const found: number[] = []
	for (const resource of food.resources) {
		const tier = resourceTiers.get(resource)?.tier
		if (tier === undefined) console.warn(`"${food.name}" uses "${resource}", which is not in resourceTiers`)
		else found.push(tier)
	}
	for (const station of splitStations(food.stations)) {
		if (station === 'gather') continue
		const tier = stationTier(station, tiers)
		if (tier === undefined) console.warn(`"${food.name}" needs "${station}", which is an unknown station`)
		else found.push(tier)
	}
	return found.length > 0 ? Math.max(...found) : undefined
}
