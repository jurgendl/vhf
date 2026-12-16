import {Chip} from '@mui/material'
import {
	AllCommunityModule,
	ModuleRegistry,
	colorSchemeVariable,
	themeMaterial,
	type ColDef,
	type FilterChangedEvent,
	type FilterModel,
	type ITooltipParams,
	type RowSelectedEvent,
	type RowSelectionOptions,
	type SelectionChangedEvent,
} from 'ag-grid-community'
import {AgGridReact, type CustomCellRendererProps} from 'ag-grid-react'
import {useMemo, useState, type Ref} from 'react'
import {MAX_SELECTED_FOODS, foodScore, isCombinable, splitStations} from './foodStats.ts'
import {choiceFilter, multiChoiceFilter, tierFilter} from './gridFilters.tsx'
import {ItemImage, ResourceAmounts} from './ItemImage.tsx'
import type {Food, ValheimFoodData} from './types/valheim-food.ts'

// Registers every free (Community) grid feature; swap for individual modules to shrink the bundle.
ModuleRegistry.registerModules([AllCommunityModule])

// `colorSchemeVariable` switches between light and dark colours with the `data-ag-theme-mode`
// attribute on <body>, which App.tsx sets from the light/dark toggle.
const gridTheme = themeMaterial.withPart(colorSchemeVariable).withParams({
	fontFamily: 'inherit',
	headerFontWeight: 600,
})

/** Distinct values of `valueOf` over all foods, sorted; `undefined` values are left out. */
function distinct<T extends string | number>(foods: readonly Food[], valueOf: (food: Food) => T | undefined): T[] {
	const values = new Set<T>()
	for (const food of foods) {
		const value = valueOf(food)
		if (value !== undefined) values.add(value)
	}
	return [...values].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
}

/**
 * Tooltip of the name cell: every displayed column as "Header: value", one per line.
 * Columns without a value or with 0 (e.g. no eitr, not starred) are left out, to keep it short.
 */
function rowSummaryTooltip({api, node}: ITooltipParams<Food>): string | undefined {
	if (!node) return undefined
	return api
		.getAllDisplayedColumns()
		// Skips the checkbox column.
		.filter((column) => !column.getColId().startsWith('ag-Grid-'))
		.map((column) => {
			const value = api.getCellValue({rowNode: node, colKey: column, useFormatter: true})
			const text = value == null ? '' : String(value).trim()
			return text === '' || Number(text) === 0 ? null : `${api.getDisplayNameForColumn(column, null)}: ${text}`
		})
		.filter((line) => line != null)
		.join('\n')
}

/** Duration filter options in minutes: ≥ 5, ≥ 10, … ≥ 50. */
const durationSteps = Array.from({length: 10}, (_, i) => (i + 1) * 5)

// Meads can't be combined into a meal, so they get no checkbox; no "select all" either, as at most 3 rows may be selected.
const rowSelection: RowSelectionOptions<Food> = {
	mode: 'multiRow',
	checkboxes: true,
	headerCheckbox: false,
	enableClickSelection: false,
	isRowSelectable: (node) => node.data != null && isCombinable(node.data),
	hideDisabledCheckboxes: true,
}

const defaultColDef: ColDef<Food> = {
	sortable: true,
	filter: true,
	floatingFilter: true,
	resizable: true,
	minWidth: 90,
}

/** Food image, a ★ for starred foods, and the name. */
function NameCell({data}: CustomCellRendererProps<Food>) {
	if (!data) return null
	return (
		<span className="name-cell">
      <ItemImage name={data.name}/>
      <span className="name-text">
        {data.starred && '★ '}
	      {data.name}
      </span>
    </span>
	)
}

/** The food type as a coloured pill, the same as in the Graph tab (`.food-type-chip` in App.scss). */
function TypeCell({data}: CustomCellRendererProps<Food>) {
	if (!data) return null
	return <span className={`food-type-chip food-type-${data.type}`}>{data.type}</span>
}

/** Each station as an uncoloured outlined pill, like the stations in the Selection tab (FoodSummary.tsx). */
function StationsCell({data}: CustomCellRendererProps<Food>) {
	if (!data) return null
	return (
		<span className="station-chips">
			{splitStations(data.stations).map((station) => (
				<Chip key={station} label={station} variant="outlined" size="small" className="food-name"/>
			))}
		</span>
	)
}

/** One image plus amount per resource; the names are in the cell's tooltip, so the resources have no title of their own. */
function ResourcesCell({data}: CustomCellRendererProps<Food>) {
	if (!data) return null
	return <ResourceAmounts resources={data.resources} nameTooltips={false}/>
}

interface FoodGridProps {
	data: ValheimFoodData
	/** The rows to show; rows that drop out of this list are also unselected. */
	foods: Food[]
	onSelectionChange?: (selected: Food[]) => void
	/** Called when a row is ticked while `MAX_SELECTED_FOODS` rows are already selected; that row is unticked again. */
	onSelectionLimitReached?: () => void
	/** Gives access to the grid's API, e.g. to unselect all rows. */
	gridRef?: Ref<AgGridReact<Food>>
	/** Column filters to start with; only read when the grid is created. */
	initialFilterModel?: FilterModel | null
	/** Called with the column filters each time they change. */
	onFilterModelChange?: (filterModel: FilterModel) => void
}

export function FoodGrid({
	data,
	foods,
	onSelectionChange,
	onSelectionLimitReached,
	gridRef,
	initialFilterModel,
	onFilterModelChange,
}: FoodGridProps) {
	// Read once, when the grid is ready: later changes to `initialFilterModel` don't touch the grid's filters.
	// (The grid's `initialState` ignores the models of the custom filters in gridFilters.tsx.)
	const [startFilterModel] = useState(initialFilterModel)

	const columnDefs = useMemo<ColDef<Food>[]>(() => {
		// The filter options are the values found in the data.
		const allFoods = Object.values(data.food)
		const tierLabel = (tier: number) => `${tier} · ${data.tiers[tier - 1]}`
		return [
			{
				field: 'name',
				pinned: 'left',
				lockPinned: true,
				width: 330,
				minWidth: 200,
				cellClass: 'food-name',
				cellRenderer: NameCell,
				tooltipValueGetter: rowSummaryTooltip,
			},
			{
				field: 'tier',
				width: 200,
				valueFormatter: (p) => (p.value ? tierLabel(p.value) : ''),
				...tierFilter(distinct(allFoods, (f) => f.tier).map((tier) => ({label: tierLabel(tier), model: tier}))),
			},
			{
				field: 'stations',
				width: 400,
				cellRenderer: StationsCell,
			},
			{
				field: 'type',
				width: 140,
				cellRenderer: TypeCell,
				...multiChoiceFilter(distinct(allFoods, (f) => f.type), (f) => f.type),
			},
			{
				field: 'starred',
				width: 130,
				// Without this the grid sees a boolean and draws a checkbox, ignoring `valueFormatter`.
				cellDataType: false,
				valueFormatter: (p) => (p.value ? `★` : ''),
				...choiceFilter(
					[
						{label: '★ starred', model: true},
						{label: 'not starred', model: false},
					],
					(food, starred) => food.starred === starred,
				),
			},
			{
				field: 'hp', headerName: 'HP',
				width: 100,
				// Coloured like the red / yellow / blue food types (`.stat-*` in App.scss).
				cellClass: 'stat-hp',
			},
			{
				field: 'stamina',
				width: 110,
				cellClass: 'stat-stamina',
			},
			{
				field: 'eitr',
				width: 100,
				cellClass: 'stat-eitr',
			},
			{
				field: 'hpPerSecond',
				headerName: 'HP / sec', width: 130,
				...choiceFilter(
					distinct(allFoods, (f) => f.hpPerSecond).map((hps) => ({label: `≥ ${hps}`, model: hps})),
					(food, min) => (food.hpPerSecond ?? 0) >= min,
				),
			},
			{
				field: 'durationInMinutes',
				headerName: 'Duration (min)', width: 150,
				...choiceFilter(
					durationSteps.map((minutes) => ({label: `≥ ${minutes} min`, model: minutes})),
					(food, min) => food.durationInMinutes >= min,
				),
			},
			{
				colId: 'score',
				headerName: 'Score',
				headerTooltip: '(HP + stamina + eitr) × duration in seconds / 100',
				width: 130,
				cellDataType: 'number',
				filter: 'agNumberColumnFilter',
				valueGetter: (p) => (p.data ? foodScore(p.data) : null),
				valueFormatter: (p) => (p.value == null ? '' : p.value.toLocaleString()),
			},
			{
				colId: 'resources',
				headerName: 'Resources',
				flex: 1,
				minWidth: 300,
				filter: 'agTextColumnFilter',
				sortable: false,
				cellRenderer: ResourcesCell,
				// The text version is still used for filtering and the tooltip.
				valueGetter: (p) =>
					Object.entries(p.data?.resources ?? {})
						.map(([resource, amount]) => `${resource} ×${amount}`)
						.join(', '),
				tooltipValueGetter: (p) => p.value,
			},
		]
	}, [data])

	return (
		<AgGridReact<Food>
			ref={gridRef}
			theme={gridTheme}
			// Needed by the custom filters in gridFilters.tsx.
			enableFilterHandlers
			rowData={foods}
			columnDefs={columnDefs}
			defaultColDef={defaultColDef}
			rowSelection={rowSelection}
			selectionColumnDef={{pinned: 'left', lockPinned: true}}
			getRowId={(p) => p.data.name}
			rowHeight={48}
			onRowSelected={(e: RowSelectedEvent<Food>) => {
				if (e.node.isSelected() && e.api.getSelectedNodes().length > MAX_SELECTED_FOODS) {
					e.node.setSelected(false)
					onSelectionLimitReached?.()
				}
			}}
			onGridReady={(e) => {
				if (startFilterModel) e.api.setFilterModel(startFilterModel)
			}}
			onFilterChanged={(e: FilterChangedEvent<Food>) => {
				// The grid's own empty start-up filters would overwrite the remembered ones.
				if (e.source === 'gridInitializing') return
				onFilterModelChange?.(e.api.getFilterModel())
			}}
			onSelectionChanged={(e: SelectionChangedEvent<Food>) =>
				onSelectionChange?.(e.api.getSelectedRows())
			}
			tooltipShowDelay={300}
		/>
	)
}
