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

/**
 * The food data as the app uses it: made by `loadFoodData` (foodData.ts) from the JSON file (`ValheimFoodJson`),
 * which has the tier and the amounts worked out.
 */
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
   * and its stations (the biome in stationInfo.ts), which the app works out itself when loading (see foodTier.ts).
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
  /**
   * Resource name (from `resourceTiers`) to the amount needed, calculated from its formula when loading
   * (see `ResourceAmountJson`). Not rounded and often fractional, so show it with `formatAmount`.
   */
  resources: Record<string, number>;
}

/**
 * A resource's amount in the JSON file: a math formula such as "4*5/6", either as the string itself or as the
 * `formula` of an object. The object can have the calculated `amount` too, which is used when there is no valid formula
 * (the export writes both). A plain number is how older files have it.
 */
export type ResourceAmountJson = number | string | { formula?: string; amount?: number };

/** A food in the JSON file: as `Food`, but with the resources' amounts as `ResourceAmountJson`. */
export interface FoodJson extends Omit<Food, 'tier' | 'resources'> {
  /**
   * Not needed: the app works out the tier itself. Only used for a food without any resource or station that has a
   * tier, and ignored once the file no longer has it.
   */
  tier?: number;
  resources: Record<string, ResourceAmountJson>;
}

/** Shape of `src/assets/valheim-food.json`. */
export interface ValheimFoodJson extends Omit<ValheimFoodData, 'food'> {
  food: Record<string, FoodJson>;
}
