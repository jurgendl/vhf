import {Box, Checkbox, FormControlLabel, ListItemText, MenuItem, NativeSelect, Select} from '@mui/material'
import type {ColDef, DoesFilterPassParams} from 'ag-grid-community'
import {useState, type ReactNode} from 'react'
import type {Food} from './types/valheim-food.ts'

// Simple column filters with fixed options, used in FoodGrid.tsx instead of AG Grid's free-text/number filters.
// Each one shows its control in the floating filter row under the header; the same control also appears in
// the column's filter popup. They rely on the grid's `enableFilterHandlers`: the grid keeps the model and
// `doesFilterPass` decides per row.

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

/** Tick any of the `values`; a row passes when its `valueOf(food)` is one of the ticked ones. No ticks = all rows. */
export function multiChoiceFilter(values: readonly string[], valueOf: (food: Food) => string): FilterColDef {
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
				renderValue={(picked) => (picked.length === 0 ? 'All' : picked.join(', '))}
			>
				{values.map((value) => (
					<MenuItem key={value} value={value} dense>
						<Checkbox size="small" checked={model?.includes(value) ?? false} />
						<ListItemText primary={value} />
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
						label={value}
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
