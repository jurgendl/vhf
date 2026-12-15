import {
	AllCommunityModule,
	ModuleRegistry,
	colorSchemeVariable,
	themeMaterial,
	type ColDef,
	type ITooltipParams,
	type RowSelectedEvent,
	type RowSelectionOptions,
	type SelectionChangedEvent,
} from 'ag-grid-community'
import {AgGridReact, type CustomCellRendererProps} from 'ag-grid-react'
import {useMemo, type Ref} from 'react'
import {MAX_SELECTED_FOODS, foodScore, isCombinable} from './foodStats.ts'
import {choiceFilter, multiChoiceFilter, tierFilter} from './gridFilters.tsx'
import {ItemImage} from './ItemImage.tsx'
import type {Food, FoodType, ValheimFoodData} from './types/valheim-food.ts'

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

/** Tooltip of the name cell: every displayed column as "Header: value", one per line. */
function rowSummaryTooltip({api, node}: ITooltipParams<Food>): string | undefined {
	if (!node) return undefined
	return api
		.getAllDisplayedColumns()
		// Skips the checkbox column.
		.filter((column) => !column.getColId().startsWith('ag-Grid-'))
		.map((column) => {
			const value = api.getCellValue({rowNode: node, colKey: column, useFormatter: true})
			const text = value == null || value === '' ? '–' : String(value)
			return `${api.getDisplayNameForColumn(column, null)}: ${text}`
		})
		.join('\n')
}

const foodTypes: readonly FoodType[] = ['red', 'yellow', 'white', 'blue', 'mead', 'feast']

/** Adds the class `food-type-<type>` to a cell, so App.scss can colour it per food type. */
const foodTypeClassRules = Object.fromEntries(
	foodTypes.map((type) => [`food-type-${type}`, (p: { data?: Food }) => p.data?.type === type]),
)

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

/** One image plus amount per resource; the names are in the cell's tooltip. */
function ResourcesCell({data}: CustomCellRendererProps<Food>) {
	if (!data) return null
	return (
		<span className="resources-cell">
      {Object.entries(data.resources).map(([resource, amount]) => (
	      <span key={resource} className="resource">
          <ItemImage name={resource}/>×{amount}
        </span>
      ))}
    </span>
	)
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
}

export function FoodGrid({data, foods, onSelectionChange, onSelectionLimitReached, gridRef}: FoodGridProps) {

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
				width: 330
			},
			{
				field: 'type',
				width: 140,
				cellClassRules: foodTypeClassRules,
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
				width: 100
			},
			{
				field: 'stamina',
				width: 110
			},
			{
				field: 'eitr',
				width: 100,
				cellClassRules: {
					'has-eitr': (p) => p.value != null
				}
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
					// Whole minutes only: the fractions of a minute (short meads) aren't useful as a lower limit.
					distinct(allFoods, (f) => f.durationInMinutes)
						.filter((minutes) => minutes >= 1)
						.map((minutes) => ({label: `≥ ${minutes} min`, model: minutes})),
					(food, min) => food.durationInMinutes >= min,
				),
			},
			{
				colId: 'score',
				headerName: 'Score',
				headerTooltip: '(HP + stamina + eitr) × duration in seconds',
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
			onSelectionChanged={(e: SelectionChangedEvent<Food>) =>
				onSelectionChange?.(e.api.getSelectedRows())
			}
			tooltipShowDelay={300}
		/>
	)
}
