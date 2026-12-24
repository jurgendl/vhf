/** Biome names in progression order; the only valid values for `ValheimFoodData.tiers`. */
export type TierNames = readonly [
  'meadows',
  'black forest',
  'swamp',
  'mountain',
  'plains',
  'mistlands',
  'ashlands',
  'deep north',
];

export type TierName = TierNames[number];

/** 1-based position in `tiers`, i.e. the biome of tier `n` is `tiers[n - 1]`. */
export type TierNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

/** Shape of `src/assets/valheim-food.json`. */
export interface ValheimFoodData {
  tiers: TierNames;
  /** Raw resources grouped per biome; index `i` matches `tiers[i]`. */
  resourceTiers: { readonly [K in keyof TierNames]: string[] };
  /** All foods, keyed by their `name`. */
  food: Record<string, Food>;
}

/** Food category: the regular food colours, plus meads and feasts. */
export type FoodType = 'red' | 'yellow' | 'white' | 'blue' | 'mead' | 'feast';

export interface Food {
  name: string;
  /**
   * 1-based biome tier, i.e. `tiers[tier - 1]`: the highest tier among the food's resources (from `resourceTiers`)
   * and its stations (the biome in stationInfo.ts), which `yarn csv2json` works out on every export, overwriting
   * the CSV's `T` column (that is only kept for a food without a resource or station that has a tier).
   */
  tier: TierNumber;
  stations?: string,
  starred: boolean;
  type: FoodType;
  /** Missing for meads. */
  hp?: number;
  /** Missing for meads. */
  stamina?: number;
  /** Only present on blue foods (and some feasts). */
  eitr?: number;
  /** Missing for most meads. */
  hpPerSecond?: number;
  /** Can be fractional, e.g. 0.17 for short-lived meads. */
  durationInMinutes: number;
  /** Resource name (from `resourceTiers`) to the amount needed; can be fractional for feasts. */
  resources: Record<string, number>;
}
