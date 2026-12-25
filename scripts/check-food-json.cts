// yarn check-json [file]  (runs `node scripts/check-food-json.cts`; Node strips the TypeScript types itself, no ts-node needed)
//
// Checks the food data, by default src/assets/valheim-food.json or else the file given as argument, and exits with
// code 1 when it finds a problem. It checks that:
// - every resource a food uses is listed in `resourceTiers`; without it the app can't tell in which biome the resource
//   is found, so the tier of the food (and the resource's tooltip, and the Resources tab) would be wrong.

// @ts-ignore
const fs = require('fs');
// @ts-ignore
const path = require('path');

/** The parts of the JSON file that are checked. */
interface FoodData {
	resourceTiers?: string[][];
	food?: Record<string, { name?: string; resources?: Record<string, unknown> }>;
}

/** What `check` found: the resources the foods use, and those not in `resourceTiers` with the foods that use them. */
interface CheckResult {
	foodCount: number;
	used: Set<string>;
	unlisted: Map<string, string[]>;
}

function check(data: FoodData): CheckResult {
	if (!Array.isArray(data.resourceTiers)) throw new Error('"resourceTiers" is missing or is not a list');
	if (typeof data.food !== 'object' || data.food === null) throw new Error('"food" is missing');

	const listed = new Set<string>(data.resourceTiers.flat());
	const used = new Set<string>();
	const unlisted = new Map<string, string[]>();
	for (const [key, food] of Object.entries(data.food)) {
		for (const resource of Object.keys(food.resources ?? {})) {
			used.add(resource);
			if (listed.has(resource)) continue;
			const foods = unlisted.get(resource) ?? [];
			foods.push(food.name ?? key);
			unlisted.set(resource, foods);
		}
	}
	return { foodCount: Object.keys(data.food).length, used, unlisted };
}

(() => {
	const file: string = path.resolve(process.argv[2] ?? path.join(__dirname, '../src/assets/valheim-food.json'));
	let result: CheckResult;
	try {
		// A byte order mark, which some editors add, would make JSON.parse fail.
		result = check(JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')));
	} catch (ex) {
		console.error(`Could not check ${file}: ${(ex as Error).message}`);
		process.exit(1);
	}

	const { foodCount, used, unlisted } = result;
	if (unlisted.size === 0) {
		console.log(`OK: the ${used.size} resources used by the ${foodCount} foods in ${file} are all listed in resourceTiers.`);
		return;
	}
	console.error(`${file}: ${unlisted.size} resource(s) used by a food but not listed in resourceTiers:`);
	for (const [resource, foods] of unlisted) {
		console.error(`  "${resource}" is used by ${foods.map((food) => `"${food}"`).join(', ')}`);
	}
	process.exitCode = 1;
})();
