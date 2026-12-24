import type {Food, TierNumber, ValheimFoodData} from './types/valheim-food.ts'

/** Where a resource is found: its tier and the biome of that tier. */
export interface ResourceTier {
	tier: TierNumber
	biome: string
}

/** The tier of every resource listed in `resourceTiers`, by resource name. */
export type ResourceTiers = ReadonlyMap<string, ResourceTier>

/** A resource's tier is the 1-based position of its group in `resourceTiers`, i.e. the order of the biomes in `tiers`. */
export function indexResourceTiers(data: Pick<ValheimFoodData, 'tiers' | 'resourceTiers'>): ResourceTiers {
	const index = new Map<string, ResourceTier>()
	for (let i = 0; i < data.tiers.length; i++) {
		for (const resource of data.resourceTiers[i]) index.set(resource, {tier: (i + 1) as TierNumber, biome: data.tiers[i]})
	}
	return index
}

/**
 * The tier of a food: the highest tier among its resources, i.e. the biome you must have reached to gather them all.
 * Resources that aren't in `resourceTiers` are ignored; with none left it keeps the food's own `tier`.
 */
export function foodTier(food: Food, resourceTiers: ResourceTiers): TierNumber {
	let highest: TierNumber | undefined
	for (const resource of Object.keys(food.resources)) {
		const tier = resourceTiers.get(resource)?.tier
		if (tier !== undefined && (highest === undefined || tier > highest)) highest = tier
	}
	return highest ?? food.tier
}

/** " (tier 5 · plains)" for a tooltip, after the resource's name; empty when the resource's tier is unknown. */
export function tierNote(resource: string, resourceTiers: ResourceTiers | undefined): string {
	const found = resourceTiers?.get(resource)
	return found ? ` (tier ${found.tier} · ${found.biome})` : ''
}
