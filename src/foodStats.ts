import type { Food } from './types/valheim-food.ts'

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
  if (left <= 0) return { hp: 0, stamina: 0, eitr: 0, hpPerSecond: 0 }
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
    { hp: 0, stamina: 0, eitr: 0, hpPerSecond: 0 },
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

  return times.map((time) => ({ time, ...sum(foods.map((food) => statsAt(food, time))) }))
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
