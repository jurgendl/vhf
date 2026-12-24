import type {TierNumber, ValheimFoodData} from './types/valheim-food.ts'

/** A biome's name with the first letter of each word uppercased, e.g. "black forest" → "Black Forest". */
export function biomeName(biome: string): string {
	return biome.replace(/(^|\s)\S/g, (letter) => letter.toUpperCase())
}

/**
 * How a biome (the same as a tier) is shown wherever it's a value, e.g. below the Biome column: "{name} ({number})",
 * like "Plains (5)". Where it has a label, e.g. in a tooltip, it follows "Biome: " (between brackets when it comes after other text).
 */
export function biomeLabel(tier: number, tiers: readonly string[]): string {
	return `${biomeName(tiers[tier - 1])} (${tier})`
}

/** The same from a biome's name, e.g. "Swamp" → "Swamp (3)"; just the name when it isn't one of `tiers`. */
export function biomeLabelOf(biome: string, tiers: readonly string[]): string {
	const tier = tiers.indexOf(biome.toLowerCase()) + 1
	return tier > 0 ? biomeLabel(tier, tiers) : biomeName(biome)
}

/** Where a resource is found: its tier and that biome's label, e.g. `{tier: 5, label: "Plains (5)"}`. */
export interface ResourceTier {
	tier: TierNumber
	label: string
}

/** The tier of every resource listed in `resourceTiers`, by resource name. */
export type ResourceTiers = ReadonlyMap<string, ResourceTier>

/** A resource's tier is the 1-based position of its group in `resourceTiers`, i.e. the order of the biomes in `tiers`. */
export function indexResourceTiers(data: Pick<ValheimFoodData, 'tiers' | 'resourceTiers'>): ResourceTiers {
	const index = new Map<string, ResourceTier>()
	for (let i = 0; i < data.tiers.length; i++) {
		for (const resource of data.resourceTiers[i]) {
			index.set(resource, {tier: (i + 1) as TierNumber, label: biomeLabel(i + 1, data.tiers)})
		}
	}
	return index
}

/** " (Biome: Plains (5))" for after a resource's name in a tooltip; empty when the resource isn't in `resourceTiers`. */
export function biomeNote(resource: string, resourceTiers: ResourceTiers | undefined): string {
	const found = resourceTiers?.get(resource)
	return found ? ` (Biome: ${found.label})` : ''
}
