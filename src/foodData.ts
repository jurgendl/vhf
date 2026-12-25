// Only the URL is bundled, not the data: the build copies the file unchanged to dist/assets/valheim-food.json
// (see vite.config.ts), so it can be replaced on the server without rebuilding the app.
import dataUrl from './assets/valheim-food.json?url'
import {foodTier} from './foodTier.ts'
import {evaluateFormula} from './formula.ts'
import {indexResourceTiers} from './resourceTiers.ts'
import type {
	Food,
	FoodJson,
	ResourceAmountJson,
	TierNumber,
	ValheimFoodData,
	ValheimFoodJson,
} from './types/valheim-food.ts'

/** Downloads valheim-food.json; asks the server whether it changed, so a replaced file is picked up right away. */
export async function loadFoodData(): Promise<ValheimFoodData> {
	const response = await fetch(dataUrl, {cache: 'no-cache'})
	if (!response.ok) throw new Error(`Could not load ${dataUrl}: ${response.status} ${response.statusText}`)
	// The file is expected in this shape (it is edited by hand, so anything wrong with its content is warned about in the console).
	return normalizeFoodData((await response.json()) as ValheimFoodJson)
}

/**
 * The data the app works with: each food gets its tier and the amounts of its resources calculated, the rest is as in the file.
 * The tier is always worked out here from the food's resources and stations, so the file doesn't need to have it.
 */
export function normalizeFoodData(json: ValheimFoodJson): ValheimFoodData {
	const resourceTiers = indexResourceTiers(json)
	const food: Record<string, Food> = {}
	for (const [key, foodJson] of Object.entries(json.food)) {
		const resources = Object.fromEntries(
			Object.entries(foodJson.resources).map(([resource, amount]) => [resource, resourceAmount(foodJson.name, resource, amount)]),
		)
		const tier = foodTier({name: foodJson.name, stations: foodJson.stations, resources: Object.keys(resources)}, json.tiers, resourceTiers)
		food[key] = {...foodJson, resources, tier: (tier ?? fallbackTier(foodJson, json.tiers.length)) as TierNumber}
	}
	return {...json, food}
}

/** The amount of `resource` in `food`: its formula calculated, else its `amount`; 0 (and a warning) when neither is usable. */
function resourceAmount(food: string, resource: string, json: ResourceAmountJson): number {
	const formula = typeof json === 'string' ? json : typeof json === 'object' ? json.formula : undefined
	const amount = typeof json === 'number' ? json : typeof json === 'object' ? json.amount : undefined
	if (formula !== undefined) {
		const value = evaluateFormula(formula)
		if (value !== undefined) return value
		console.warn(`"${food}": the amount of "${resource}" has an invalid formula "${formula}"${amount === undefined ? '' : `, using its amount ${amount}`}`)
	} else if (amount === undefined) {
		console.warn(`"${food}": the amount of "${resource}" has neither a formula nor an amount`)
	}
	return amount ?? 0
}

/** For a food without a resource or station that has a tier: the tier written in the file if it is a valid one, else the first. */
function fallbackTier(food: FoodJson, tierCount: number): number {
	const written = food.tier
	const valid = written !== undefined && Number.isInteger(written) && written >= 1 && written <= tierCount
	console.warn(`"${food.name}" has no resource or station with a tier, so its tier is ${valid ? `the ${written} in the file` : '1'}`)
	return valid ? written : 1
}
