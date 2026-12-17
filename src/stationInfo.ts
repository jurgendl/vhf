/** Where a crafting station (or a cauldron upgrade) comes from, shown in the station tooltips. */
export interface StationInfo {
	/** Name as shown, e.g. "Cooking Station" or, for an upgrade, "Spice rack". */
	name: string
	/** The biome where it (or what it needs) becomes available. */
	biome: string
	/** Where it's made: a crafting station, or e.g. the Bog Witch. */
	at: string
	/** What it's made of; empty when it isn't crafted. */
	materials: string[]
}

/** The crafting stations by their name in the food data (lower case, without level). */
export const stationInfo: Readonly<Record<string, StationInfo>> = {
	cauldron: {name: 'Cauldron', biome: 'Black Forest', at: 'Forge', materials: ['Tin']},
	'cooking station': {name: 'Cooking Station', biome: 'Swamp', at: 'Workbench', materials: ['Stone', 'Wood', 'Iron nails']},
	fermenter: {name: 'Fermenter', biome: 'Black Forest', at: 'Workbench', materials: ['Finewood', 'Bronze', 'Resin']},
	'food preparation table': {
		name: 'Food Preparation Table',
		biome: 'Swamp',
		at: 'Workbench',
		materials: ['Iron', 'Finewood', 'Leather scraps'],
	},
	'iron cooking station': {name: 'Iron Cooking Station', biome: 'Swamp', at: 'Forge', materials: ['Chain', 'Iron']},
	'mead ketill': {name: 'Mead Ketill', biome: 'Black Forest', at: 'Forge', materials: ['Tin', 'Copper', 'Leather scraps']},
	'serving tray': {name: 'Serving Tray', biome: 'Swamp', at: 'Bog Witch', materials: []},
	'stone oven': {name: 'Stone Oven', biome: 'Plains', at: 'Artisan Table', materials: ['Iron', 'Stone', 'Surtling core']},
	windmill: {name: 'Windmill', biome: 'Plains', at: 'Artisan Table', materials: ['Stone', 'Wood', 'Iron nails']},
}

/** The cauldron's upgrades by the level they give: a "cauldron lvl 3" food needs the upgrades for levels 2 and 3. */
export const cauldronUpgrades: Readonly<Record<number, StationInfo>> = {
	2: {
		name: 'Spice rack',
		biome: 'Swamp',
		at: 'Workbench',
		materials: ['Dandelion', 'Carrot', 'Mushroom', 'Thistle', 'Turnip'],
	},
	3: {
		name: "Butcher's table",
		biome: 'Swamp',
		at: 'Workbench',
		materials: ['Ancient bark', 'Corewood', 'Finewood', 'Silver'],
	},
	4: {name: 'Pots and pans', biome: 'Plains', at: 'Workbench', materials: ['Iron', 'Copper', 'Black metal', 'Finewood']},
	5: {name: 'Mortar and pestle', biome: 'Mistlands', at: 'Workbench', materials: ['Black marble', 'Finewood', 'Corewood']},
	6: {
		name: 'Rolling pins and cutting boards',
		biome: 'Ashlands',
		at: 'Workbench',
		materials: ['Ashwood', 'Finewood', 'Flametal'],
	},
	7: {name: 'Smoker', biome: 'Deep North', at: 'Workbench', materials: ['Bloodgold', 'Timberwood']},
}
