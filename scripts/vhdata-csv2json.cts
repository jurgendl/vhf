// yarn csv2json  (runs `node scripts/vhdata-csv2json.cts`; Node strips the TypeScript types itself, no ts-node needed)

// @ts-ignore
const fs = require('fs');
// @ts-ignore
const path = require('path');
// @ts-ignore
const csv = require('csv-parser');
// @ts-ignore
const { Readable } = require('stream');
// The app's own station data (the biome of each station), so a station's tier isn't repeated here.
// @ts-ignore
const { stationInfo, cauldronUpgrades } = require('../src/stationInfo.ts');
// @ts-ignore
const { splitStations, parseStation } = require('../src/foodStats.ts');

class Food {
	name: string | undefined;
	tier: number | undefined;
	stations: string | undefined;
	starred: boolean | undefined;
	hp: number | undefined;
	stamina: number | undefined;
	eitr: number | undefined;
	type: string | undefined;
	hpPerSecond: number | undefined;
	durationInMinutes: number | undefined;
	resources: Record<string, number> = {};
}

class VHData {
	tiers: string[] = [
		"meadows", //1
		"black forest", //2
		"swamp", //3
		"mountain", //4
		"plains", //5
		"mistlands", //6
		"ashlands",//7
		"deep north"//8
	];

	resourceTiers: string[][] = [
		"raspberries\thoney\tneck tail\tboar meat\tdeer meat\tfish\tgreydwarf eye\tmushroom\tdandelion\tcoal\tfeathers\tperch".split("\t").map((s) => s.trim()), // 1 meadows
		"bear meat\tblueberries\tcarrot\tyellow mushroom\tthistle\ttrollfish".split("\t").map((s) => s.trim()), // 2 black forest
		"turnip\tooze\tentrails\tbloodbag\tserpent meat\ttoadstool\tcured squirrel hamstring\tfresh seaweed\tpowdered dragon eggshells\tpungent pebbles\tfragrant bundle\tseafarer's herbs\twoodland herb blend".split("\t").map((s) => s.trim()), // 3 swamp
		"onion\twolf meat\tfreeze gland".split("\t").map((s) => s.trim()), // 4 mountain
		"mountain peak pepper\tcloudberries\tlox meat\tbarley\tgrouper".split("\t").map((s) => s.trim()), // 5 plains
		"grasslands herbalist harvest\tegg\tchicken meat\tmagecap \tjotun puffs \tseeker meat \thare meat\tblood clot\tsap\troyal jelly\tanglerfish\tscale hide".split("\t").map((s) => s.trim()), // 6 mistlands
		"herbs of the hidden hills\tfiddlehead\tsmoke puff\tvineberry cluster\tvolture egg\tvolture meat\tasksvin tail\tbonemaw meat".split("\t").map((s) => s.trim()), // 7 ashlands
		"moose meat\tlingonberries\tpoteitr\tkale\toats\toat flour\toat milk\tseal blubber\tice\tfiery spice powder".split("\t").map((s) => s.trim()), // 8
	];

	food: Record<string, Food> = {};
}

(() => {
	try {
		console.log('Converting CSV to JSON...');

		const data = new VHData();
		//console.log(data);
		const csvHeaders: string[] = [];
		// the PowerShell export (Set-Content -Encoding UTF8) writes a UTF-8 BOM;
		// csv-parser does not strip it, which turns the first header into '﻿"name"' (row.name undefined)
		const csvText: string = fs.readFileSync(path.join(__dirname, 'valheim-food.csv'), 'utf8').replace(/^﻿/, '');
		Readable.from([csvText]).pipe(csv({ mapHeaders: ({ header }: { header: string }) => header.trim() }))
			.on('headers', (headers: any) => {
				// every column after "m" (duration in minutes) is a resource, except the ones in nonResourceColumns
				const firstResourceIndex = headers.indexOf('m') + 1;
				if (firstResourceIndex === 0) throw new Error(`Column "m" not found in headers: ${headers}`);
				// "score" is the spreadsheet's own score, not a resource (the app calculates its score itself)
				const nonResourceColumns = new Set(['score']);
				let i = 0;
				for (const header of headers) {
					if (i >= firstResourceIndex && !nonResourceColumns.has(header)) {
						//console.log(`${header}`);
						csvHeaders.push(header);
					}
					i++;
				}
			})
			.on('data', (row: any) => {
				console.log(row);
				console.log(row.name);

				const food = new Food();

				food.name = row.name;
				data.food[food.name!] = food;

				food.tier = parseInt(row.T);

				if(row.stations) food.stations = row.stations;

				food.starred = row['*'] === '*';

				const hp = row.hp;
				if (hp !== null && hp !== undefined && hp.trim() !== '' && hp.trim() !== '0') {
					food.hp = parseInt(hp);
				}

				const stamina = row.sta;
				if (stamina !== null && stamina !== undefined && stamina.trim() !== '' && stamina.trim() !== '0') {
					food.stamina = parseInt(stamina);
				}

				const eitr = row.eitr;
				if (eitr !== null && eitr !== undefined && eitr.trim() !== '' && eitr.trim() !== '0') {
					food.eitr = parseInt(eitr);
				}

				const type: string = row.type
				if (type.charAt(0) == "y") food.type = 'yellow';
				else if (type.charAt(0) == "w") food.type = 'white';
				else if (type.charAt(0) == "b") food.type = 'blue';
				else if (type.charAt(0) == "r") food.type = 'red';
				else if (type.charAt(0) == "m") food.type = 'mead';
				else if (type.charAt(0) == "f") food.type = 'feast';
				else throw new Error(`Invalid type ${type}`);

				const hpPerSecond = row['hp/s'];
				if (hpPerSecond !== null && hpPerSecond !== undefined && hpPerSecond.trim() !== '' && hpPerSecond.trim() !== '0') {
					if (hpPerSecond.includes(',')) {
						food.hpPerSecond = parseFloat(hpPerSecond.replace(',', '.'));
					} else if (hpPerSecond.includes('.')) {
						food.hpPerSecond = parseFloat(hpPerSecond);
					} else {
						food.hpPerSecond = parseInt(hpPerSecond);
					}
				}

				const durationInMinutes = row.m;
				if (durationInMinutes !== null && durationInMinutes !== undefined && durationInMinutes.trim() !== '' && durationInMinutes.trim() !== '0') {
					if (durationInMinutes.includes(',')) {
						food.durationInMinutes = parseFloat(durationInMinutes.replace(',', '.'));
					} else if (durationInMinutes.includes('.')) {
						food.durationInMinutes = parseFloat(durationInMinutes);
					} else {
						food.durationInMinutes = parseInt(durationInMinutes);
					}
				}

				data.food[food.name!] = food;

				for (const header of csvHeaders) {
					let val = row[header];
					if (val !== null && val !== undefined && val.trim() !== '') {
						if (val.toString().includes(',')) {
							val = val.toString().replace(',', '.');
						}
						food.resources[header] = parseFloat(val);
					}
				}

				console.log(food);
			})
			.on('end', () => {
				// The tier of a food is the highest tier among its resources (the position of their group in
				// `resourceTiers`) and its stations (the position of their biome in `tiers`): the biome you must have
				// reached to gather and cook it. The "T" column of the CSV (typed in by hand) is overwritten by this;
				// it is only kept for a food without any resource or station that has a tier.
				const resourceTier = new Map<string, number>();
				data.resourceTiers.forEach((resources, i) => resources.forEach((resource) => resourceTier.set(resource, i + 1)));
				// 0 for a biome that isn't in `tiers`.
				const biomeTier = (biome: string): number => data.tiers.indexOf(biome.toLowerCase()) + 1;
				// A cauldron of level N also needs the upgrades for levels 2 to N; "gather" is no station (picked up as is).
				const stationTier = (station: string): number => {
					if (station === 'gather') return 0;
					const { name, level } = parseStation(station);
					const info = stationInfo[name];
					if (!info) {
						console.warn(`WARNING: unknown station "${station}"`);
						return 0;
					}
					const tiers = [biomeTier(info.biome)];
					for (let upgrade = 2; upgrade <= level; upgrade++) tiers.push(biomeTier(cauldronUpgrades[upgrade]?.biome ?? ''));
					return Math.max(...tiers);
				};
				for (const food of Object.values(data.food)) {
					const resourceTiers: number[] = [];
					for (const resource of Object.keys(food.resources)) {
						const tier = resourceTier.get(resource);
						if (tier === undefined) console.warn(`WARNING: "${food.name}" uses "${resource}", which is not in resourceTiers`);
						else resourceTiers.push(tier);
					}
					const stationTiers = splitStations(food.stations).map(stationTier);
					const known = [...resourceTiers, ...stationTiers].filter((tier) => tier > 0);
					if (known.length === 0) continue;
					const tier = Math.max(...known);
					if (tier !== food.tier) {
						console.warn(`Tier of "${food.name}": ${food.tier} in the CSV, ${tier} calculated (resources ${Math.max(0, ...resourceTiers)}, stations ${Math.max(0, ...stationTiers)})`);
					}
					food.tier = tier;
				}

				//console.log(data);
				const outputFile = path.join(__dirname, '../src/assets/valheim-food.json');
				fs.writeFileSync(outputFile, JSON.stringify(data, null, 2));
				console.log('Conversion completed successfully.');
			});
	} catch (ex) {
		console.error('Error during conversion:', ex);
	}
})();
