import {
	Box,
	Button,
	Checkbox,
	FormControlLabel,
	ListItemText,
	MenuItem,
	NativeSelect,
	Select,
	Typography,
} from '@mui/material'
import type {ColDef, DoesFilterPassParams} from 'ag-grid-community'
import {useState, type ReactNode} from 'react'
import {compareText, parseStation, splitStations} from './foodStats.ts'
import type {Food} from './types/valheim-food.ts'

// Simple column filters with fixed options, used in FoodGrid.tsx instead of AG Grid's free-text/number filters.
// Each one shows its control in the floating filter row under the header; the same control also appears in
// the column's filter popup (except the Stations filter, whose form only fits in the popup). They rely on
// the grid's `enableFilterHandlers`: the grid keeps the model and `doesFilterPass` decides per row.

/** The props the grid passes to both the popup filter and the floating filter. */
interface FilterProps<M> {
	model: M | null
	onModelChange: (model: M | null) => void
}

type FilterColDef = Pick<ColDef<Food>, 'filter' | 'floatingFilterComponent' | 'suppressFloatingFilterButton'>

/** Builds the column settings for a filter whose `Control` is used both in the popup and the floating row. */
function columnFilter<M>(Control: (props: FilterProps<M>) => ReactNode, passes: (food: Food, model: M) => boolean): FilterColDef {
	return {
		filter: {
			component: (props: FilterProps<M>) => (
				<Box sx={{p: 2, minWidth: 220}}>
					<Control {...props} />
				</Box>
			),
			doesFilterPass: ({data, model}: DoesFilterPassParams<Food, unknown, M>) => data != null && passes(data, model),
		},
		floatingFilterComponent: Control,
		// The floating row already holds the whole control, so its extra popup button isn't needed.
		suppressFloatingFilterButton: true,
	}
}

export interface ChoiceOption<M> {
	label: string
	model: M
}

/** A dropdown with "All" and fixed `options`; a row passes when `passes(food, chosen option's model)`. */
export function choiceFilter<M>(options: readonly ChoiceOption<M>[], passes: (food: Food, model: M) => boolean): FilterColDef {
	function ChoiceControl({model, onModelChange}: FilterProps<M>) {
		const key = JSON.stringify(model)
		const index = model == null ? -1 : options.findIndex((o) => JSON.stringify(o.model) === key)
		return (
			<NativeSelect
				fullWidth
				value={index}
				onChange={(e) => {
					const i = Number(e.target.value)
					onModelChange(i < 0 ? null : options[i].model)
				}}
			>
				<option value={-1}>All</option>
				{options.map((o, i) => (
					<option key={o.label} value={i}>{o.label}</option>
				))}
			</NativeSelect>
		)
	}
	return columnFilter(ChoiceControl, passes)
}

export interface TierFilterModel {
	/** `eq`: exactly this tier; `lte`: this tier or lower. */
	op: 'eq' | 'lte'
	tier: number
}

/** "=" or "≤" plus a dropdown of the `tiers` found in the data. */
export function tierFilter(tiers: readonly ChoiceOption<number>[]): FilterColDef {
	function TierControl({model, onModelChange}: FilterProps<TierFilterModel>) {
		// Kept locally too, so the chosen operator isn't lost while no tier is chosen.
		const [op, setOp] = useState<TierFilterModel['op']>(model?.op ?? 'eq')
		return (
			<Box sx={{display: 'flex', gap: 1, width: '100%'}}>
				<NativeSelect
					value={model?.op ?? op}
					onChange={(e) => {
						const next = e.target.value as TierFilterModel['op']
						setOp(next)
						if (model) onModelChange({...model, op: next})
					}}
					sx={{width: 48, flexShrink: 0}}
				>
					<option value="eq">=</option>
					<option value="lte">≤</option>
				</NativeSelect>
				<NativeSelect
					fullWidth
					value={model?.tier ?? ''}
					onChange={(e) =>
						onModelChange(e.target.value === '' ? null : {op: model?.op ?? op, tier: Number(e.target.value)})
					}
				>
					<option value="">All</option>
					{tiers.map((t) => (
						<option key={t.model} value={t.model}>{t.label}</option>
					))}
				</NativeSelect>
			</Box>
		)
	}
	return columnFilter(TierControl, (food, {op, tier}) => (op === 'eq' ? food.tier === tier : food.tier <= tier))
}

/**
 * Tick any of the `values`; a row passes when its `valueOf(food)` is one of the ticked ones. No ticks = all rows.
 * `label` is how a value is shown, so it can match the column's own text (the filter model keeps the value as is).
 */
export function multiChoiceFilter(
	values: readonly string[],
	valueOf: (food: Food) => string,
	label: (value: string) => string = (value) => value,
): FilterColDef {
	const toModel = (picked: string[]) => (picked.length === 0 ? null : picked)

	/** Compact dropdown with a checkbox per value, for the floating filter row. */
	function MultiChoiceDropdown({model, onModelChange}: FilterProps<string[]>) {
		return (
			<Select
				multiple
				fullWidth
				displayEmpty
				variant="standard"
				value={model ?? []}
				onChange={(e) => onModelChange(toModel(e.target.value as string[]))}
				renderValue={(picked) => (picked.length === 0 ? 'All' : picked.map(label).join(', '))}
			>
				{values.map((value) => (
					<MenuItem key={value} value={value} dense>
						<Checkbox size="small" checked={model?.includes(value) ?? false} />
						<ListItemText primary={label(value)} />
					</MenuItem>
				))}
			</Select>
		)
	}

	/** Plain checkboxes for the popup: a dropdown menu would open outside it and close the popup. */
	function MultiChoiceList({model, onModelChange}: FilterProps<string[]>) {
		const picked = model ?? []
		return (
			<Box sx={{display: 'grid'}}>
				{values.map((value) => (
					<FormControlLabel
						key={value}
						label={label(value)}
						control={
							<Checkbox
								size="small"
								checked={picked.includes(value)}
								onChange={(e) =>
									onModelChange(toModel(e.target.checked ? [...picked, value] : picked.filter((v) => v !== value)))
								}
							/>
						}
					/>
				))}
			</Box>
		)
	}

	const passes = (food: Food, model: string[]) => model.includes(valueOf(food))
	return {...columnFilter(MultiChoiceList, passes), floatingFilterComponent: MultiChoiceDropdown}
}

/** The stations you have, for the Stations filter: station name → level you have (0 for stations without levels). */
export interface StationsFilterModel {
	owned: Record<string, number>
}

/** Whether `model` is a Stations filter model (and not e.g. an older text filter model still stored in the browser). */
function isStationsModel(model: unknown): model is StationsFilterModel {
	return model != null && typeof model === 'object' && 'owned' in model && model.owned != null && typeof model.owned === 'object'
}

/** The stations a food needs, without "gather" (a food you pick up as is). */
function neededStations(food: Food) {
	return splitStations(food.stations)
		.map(parseStation)
		.filter((station) => station.name !== 'gather')
}

/** A food passes when you have every station it needs, at its level or higher. */
function canMake(food: Food, owned: Readonly<Record<string, number>>): boolean {
	return neededStations(food).every(({name, level}) => owned[name] !== undefined && owned[name] >= level)
}

/**
 * Adds `station` (e.g. "cauldron lvl 2", as in the Stations column) to the stations you have in `model`,
 * keeping a higher level you already have. Without a Stations filter yet, you start with only this station.
 */
export function withOwnedStation(model: unknown, station: string): StationsFilterModel {
	const owned = isStationsModel(model) ? model.owned : {}
	const {name, level} = parseStation(station)
	// "gather" isn't a station you can have: the filter always lets those foods through.
	if (name === 'gather') return {owned}
	return {owned: {...owned, [name]: Math.max(level, owned[name] ?? 0)}}
}

/**
 * "Stations you have": tick the stations you own, with a level for stations that have levels (the cauldron).
 * Only the foods you can make with them are shown; foods you gather always are. Nothing ticked = no filter.
 * The popup holds the form; the floating row shows what's ticked and opens the popup when clicked.
 */
export function stationsFilter(foods: readonly Food[]): FilterColDef {
	// Every station with the highest level any food needs (0 for stations without levels), by name.
	const maxLevels = new Map<string, number>()
	for (const food of foods) {
		for (const {name, level} of neededStations(food)) maxLevels.set(name, Math.max(level, maxLevels.get(name) ?? 0))
	}
	const stations = [...maxLevels].sort(([a], [b]) => compareText(a, b))

	/** "cauldron lvl 3, cooking station", or "All" without a filter. */
	const summary = (model: unknown) =>
		isStationsModel(model)
			? Object.entries(model.owned)
				.sort(([a], [b]) => compareText(a, b))
				.map(([name, level]) => (level > 0 ? `${name} lvl ${level}` : name))
				.join(', ')
			: 'All'

	function StationsForm({model, onModelChange}: FilterProps<StationsFilterModel>) {
		const owned = isStationsModel(model) ? model.owned : {}
		const update = (next: Record<string, number>) =>
			onModelChange(Object.keys(next).length === 0 ? null : {owned: next})
		return (
			<Box sx={{p: 2, display: 'grid', gap: 0.5, minWidth: 300}}>
				<Typography variant="subtitle2">Stations you have</Typography>
				{stations.map(([name, maxLevel]) => {
					const have = owned[name] !== undefined
					return (
						<Box key={name} sx={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2}}>
							<FormControlLabel
								label={name}
								sx={{textTransform: 'capitalize'}}
								control={
									<Checkbox
										size="small"
										checked={have}
										onChange={(e) => {
											const next = {...owned}
											// A newly ticked station starts at its highest level.
											if (e.target.checked) next[name] = maxLevel
											else delete next[name]
											update(next)
										}}
									/>
								}
							/>
							{maxLevel > 0 && (
								<NativeSelect
									value={owned[name] ?? maxLevel}
									disabled={!have}
									onChange={(e) => update({...owned, [name]: Number(e.target.value)})}
									sx={{width: 80}}
								>
									{Array.from({length: maxLevel}, (_, i) => i + 1).map((level) => (
										<option key={level} value={level}>lvl {level}</option>
									))}
								</NativeSelect>
							)}
						</Box>
					)
				})}
				<Typography variant="body2" color="text.secondary" sx={{maxWidth: 300, mt: 1}}>
					Shows only the foods you can make with the ticked stations. Foods you gather always show.
				</Typography>
				<Box sx={{display: 'flex', justifyContent: 'flex-end', gap: 1}}>
					<Button size="small" onClick={() => update(Object.fromEntries(stations))}>Tick all</Button>
					<Button size="small" onClick={() => onModelChange(null)}>Clear</Button>
				</Box>
			</Box>
		)
	}

	/** The ticked stations as text; clicking it opens the popup form. */
	function StationsSummary({model, showParentFilter}: FilterProps<StationsFilterModel> & {showParentFilter?: () => void}) {
		const text = summary(model)
		return (
			<Box
				component="button"
				type="button"
				onClick={showParentFilter}
				title={isStationsModel(model) ? `Stations you have: ${text}` : 'Set the stations you have'}
				sx={{
					all: 'unset',
					cursor: 'pointer',
					width: '100%',
					overflow: 'hidden',
					textOverflow: 'ellipsis',
					whiteSpace: 'nowrap',
					borderBottom: 1,
					borderColor: 'divider',
					py: 0.5,
				}}
			>
				{text}
			</Box>
		)
	}

	return {
		filter: {
			component: StationsForm,
			// Rows always pass an older (text) model, which this filter can't read.
			doesFilterPass: ({data, model}: DoesFilterPassParams<Food, unknown, StationsFilterModel>) =>
				data != null && (!isStationsModel(model) || canMake(data, model.owned)),
		},
		floatingFilterComponent: StationsSummary,
		// Like the other custom filters: the filter icon (and its "filtered" dot) goes in the header, not in the
		// floating row; the summary text there opens the popup too.
		suppressFloatingFilterButton: true,
	}
}
