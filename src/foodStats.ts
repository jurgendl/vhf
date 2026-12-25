import type {Food} from './types/valheim-food.ts'

/** Valheim lets you eat at most 3 foods at once. */
export const MAX_SELECTED_FOODS = 3

/** Meads are potions, not one of the 3 food slots, so they can't be part of a meal. */
export function isCombinable(food: Food): boolean {
	return food.type !== 'mead'
}

export interface Stats {
	hp: number
	stamina: number
	eitr: number
	hpPerSecond: number
}

/** A point on the stat chart: summed stats `time` minutes after eating. */
export interface StatPoint extends Stats {
	time: number
}

/**
 * Valheim's food decay: HP, stamina and eitr shrink as a food wears off, as
 * current bonus = base bonus × (remaining duration / base duration)^0.3,
 * so they stay high and drop steeply near the end: with 75% of the time left you
 * still get 92% of the stats, at 50% → 81%, at 25% → 66%, at 10% → 50%.
 */
const DECAY_EXPONENT = 0.3

/** Stats of one food `time` minutes after eating it; all 0 once it has worn off. HP/s does not decay. */
function statsAt(food: Food, time: number): Stats {
	const left = food.durationInMinutes - time
	if (left <= 0) return {hp: 0, stamina: 0, eitr: 0, hpPerSecond: 0}
	const factor = (left / food.durationInMinutes) ** DECAY_EXPONENT
	return {
		hp: (food.hp ?? 0) * factor,
		stamina: (food.stamina ?? 0) * factor,
		eitr: (food.eitr ?? 0) * factor,
		hpPerSecond: food.hpPerSecond ?? 0,
	}
}

function sum(stats: Stats[]): Stats {
	return stats.reduce(
		(total, s) => ({
			hp: total.hp + s.hp,
			stamina: total.stamina + s.stamina,
			eitr: total.eitr + s.eitr,
			hpPerSecond: total.hpPerSecond + s.hpPerSecond,
		}),
		{hp: 0, stamina: 0, eitr: 0, hpPerSecond: 0},
	)
}

/** Summed stats right after eating, i.e. at full value. */
export function totalStats(foods: readonly Food[]): Stats {
	return sum(foods.map((food) => statsAt(food, 0)))
}

/**
 * Summed stats once per minute, from eating (minute 0) until the last food wears off.
 * Each food adds to the sum only until its own duration ends.
 */
export function statCurve(foods: readonly Food[]): StatPoint[] {
	if (foods.length === 0) return []
	const end = Math.max(...foods.map((f) => f.durationInMinutes))
	const times: number[] = []
	for (let minute = 0; minute < end; minute++) times.push(minute)
	// The end itself too, also when it isn't a whole minute.
	times.push(end)

	return times.map((time) => ({time, ...sum(foods.map((food) => statsAt(food, time)))}))
}

/** Every resource needed for all `foods`, with the amounts added up, in order of first use. */
export function totalResources(foods: readonly Food[]): [resource: string, amount: number][] {
	const totals = new Map<string, number>()
	for (const food of foods) {
		for (const [resource, amount] of Object.entries(food.resources)) {
			totals.set(resource, (totals.get(resource) ?? 0) + amount)
		}
	}
	return [...totals]
}

/** Rounds to at most 2 decimals and drops trailing zeros, e.g. 0.30000000000000004 → "0.3". */
export function formatNumber(value: number): string {
	return String(Math.round(value * 100) / 100)
}

/**
 * A resource amount as shown: rounded to 1 decimal and without a trailing zero, so 4*5/6 = 3.3333… is "3.3" and
 * 5/3 = 1.6666… is "1.7". An amount that would show as 0 keeps 2 decimals instead (0.04 is "0.04", not "0").
 */
export function formatAmount(amount: number): string {
	const rounded = Math.round(amount * 10) / 10
	return rounded === 0 ? formatNumber(amount) : String(rounded)
}

/**
 * How much a food gives over its whole duration: (HP + stamina + eitr) × duration in seconds / 100, rounded.
 * `null` for foods without any of those stats (most meads).
 */
export function foodScore(food: Food): number | null {
	if (food.hp == null && food.stamina == null && food.eitr == null) return null
	const stats = (food.hp ?? 0) + (food.stamina ?? 0) + (food.eitr ?? 0)
	return Math.round((stats * food.durationInMinutes * 60) / 100)
}

/** The text with the first letter of each word uppercased, e.g. "askvin tail" → "Askvin Tail", "black forest" → "Black Forest". */
export function capitalizeWords(text: string): string {
	return text.replace(/(^|\s)\S/g, (letter) => letter.toUpperCase())
}

/** Compares names alphabetically, ignoring case (and accents). */
export function compareText(a: string, b: string): number {
	return a.localeCompare(b, undefined, {sensitivity: 'base'})
}

/** The foods sorted by tier (low to high), then type, then name (both alphabetically, ignoring case). */
export function sortFoods(foods: readonly Food[]): Food[] {
	return [...foods].sort((a, b) => a.tier - b.tier || compareText(a.type, b.type) || compareText(a.name, b.name))
}

/** The stations in a food's `stations` text, which separates them by "&" or ","; trimmed, in lower case, empty ones left out. */
export function splitStations(stations: string | undefined): string[] {
	return (stations ?? '')
		.split(/[&,]/)
		.map((station) => station.trim().toLowerCase())
		.filter((station) => station !== '')
}

/** A station split into its name and level, e.g. "cauldron lvl 2" → {name: "cauldron", level: 2}; level 0 when it has none. */
export function parseStation(station: string): {name: string; level: number} {
	const match = /^(.*?)\s+(?:lvl\s*)?(\d+)$/.exec(station)
	return match ? {name: match[1], level: Number(match[2])} : {name: station, level: 0}
}

/**
 * The crafting stations the foods need, alphabetically. A food's `stations` lists them separated by "&" or ",".
 * Of a station that ends in a level number (e.g. "cauldron lvl 2"), only the highest level is kept.
 * "gather" is not a station (the food is picked up as is), so it's left out.
 */
export function requiredStations(foods: readonly Food[]): string[] {
	const highestLevel = new Map<string, number | null>()
	for (const food of foods) {
		for (const station of splitStations(food.stations)) {
			if (station === 'gather') continue
			const match = /^(.*?)\s*(\d+)$/.exec(station)
			const base = match ? match[1] : station
			const level = match ? Number(match[2]) : null
			const known = highestLevel.get(base)
			if (!highestLevel.has(base) || (level != null && (known == null || level > known))) {
				highestLevel.set(base, level)
			}
		}
	}
	return [...highestLevel]
		.map(([base, level]) => (level == null ? base : `${base} ${level}`))
		.sort(compareText)
}
