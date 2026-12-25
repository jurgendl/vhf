import {Chip} from '@mui/material'
import {
	AllCommunityModule,
	ModuleRegistry,
	colorSchemeVariable,
	themeMaterial,
	type ColDef,
	type FilterChangedEvent,
	type FilterModel,
	type GridApi,
	type IRowNode,
	type ITooltipParams,
	type PostSortRowsParams,
	type RowSelectedEvent,
	type RowSelectionOptions,
	type SelectionChangedEvent,
} from 'ag-grid-community'
import {AgGridReact, type CustomCellRendererProps} from 'ag-grid-react'
import {useMemo, useState, type Ref} from 'react'
import {MAX_SELECTED_FOODS, capitalizeWords, compareText, foodScore, formatAmount, isCombinable, splitStations} from './foodStats.ts'
import {choiceFilter, multiChoiceFilter, stationsFilter, tierFilter, withOwnedStation} from './gridFilters.tsx'
import {ItemImage, ResourceAmounts} from './ItemImage.tsx'
import {biomeLabel, biomeNote, type ResourceTiers} from './resourceTiers.ts'
import {StationTooltip} from './StationTooltip.tsx'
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

/**
 * After sorting on other columns, rows that are equal on every sorted column are put in name order
 * (alphabetically, ignoring case) instead of keeping their starting order. Not when sorting on the name itself.
 */
function sortTiesByName({api, nodes}: PostSortRowsParams<Food>): void {
	const sortedColumns = api.getColumnState().filter((column) => column.sort != null)
	if (sortedColumns.length === 0 || sortedColumns.some((column) => column.colId === 'name')) return
	const sortValues = nodes.map((node) =>
		sortedColumns.map((column) => api.getCellValue({rowNode: node, colKey: column.colId})),
	)
	const sameSortValues = (a: number, b: number) => sortValues[a].every((value, i) => value === sortValues[b][i])
	const byName = (a: IRowNode<Food>, b: IRowNode<Food>) => compareText(a.data?.name ?? '', b.data?.name ?? '')
	// Walks the runs of rows with the same sort values and sorts each run by name, in place.
	let start = 0
	for (let i = 1; i <= nodes.length; i++) {
		if (i < nodes.length && sameSortValues(i, start)) continue
		if (i - start > 1) nodes.splice(start, i - start, ...nodes.slice(start, i).sort(byName))
		start = i
	}
}

/** Sets the filter of column `colId` to `model` (replacing its current filter) and applies it. */
function setColumnFilter(api: GridApi<Food>, colId: string, model: unknown): void {
	void api.setColumnFilterModel(colId, model).then(() => api.onFilterChanged())
}

/** Duration filter options in minutes: ≥ 5, ≥ 10, … ≥ 50. */
const durationSteps = Array.from({length: 10}, (_, i) => (i + 1) * 5)

/** HP/sec filter options: ≥ 1, ≥ 2, … ≥ 10. */
const hpPerSecondSteps = Array.from({length: 10}, (_, i) => i + 1)

// Meads can't be combined into a meal, so they get no checkbox; no "select all" either, as at most 3 rows may be selected.
const rowSelection: RowSelectionOptions<Food> = {
	mode: 'multiRow',
	checkboxes: true,
	headerCheckbox: false,
	enableClickSelection: false,
	isRowSelectable: (node) => node.data != null && isCombinable(node.data),
	hideDisabledCheckboxes: true,
}

/**
 * Puts a column's filter icon (and its "filtered" dot) in the header instead of next to the input in the
 * floating filter row, like the custom filters in gridFilters.tsx. The floating input still works as before.
 */
const filterIconInHeader: Pick<ColDef<Food>, 'suppressFloatingFilterButton'> = {suppressFloatingFilterButton: true}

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

/**
 * Each station as an uncoloured outlined pill, like the stations in the Selection tab (FoodSummary.tsx).
 * Clicking one (except "gather") adds it to the stations you have in the column's filter (see `stationsFilter` in gridFilters.tsx).
 */
function StationsCell({data, api, tiers}: CustomCellRendererProps<Food> & {tiers: readonly string[]}) {
	if (!data) return null
	return (
		<span className="station-chips">
			{splitStations(data.stations).map((station) => (
				// The tooltip tells where the station comes from (see stationInfo.ts) and what clicking does.
				// "gather" isn't a station you can have, so that pill isn't clickable.
				<StationTooltip
					key={station}
					station={station}
					tiers={tiers}
					hint={station === 'gather' ? undefined : 'Click to add it to the stations you have (Stations filter)'}
				>
					<Chip
						label={station}
						variant="outlined"
						size="small"
						className="food-name"
						onClick={
							station === 'gather'
								? undefined
								: () => setColumnFilter(api, 'stations', withOwnedStation(api.getColumnFilterModel('stations'), station))
						}
					/>
				</StationTooltip>
			))}
		</span>
	)
}

/**
 * One image plus amount per resource; the names are in the cell's tooltip, so the resources have no title of their own.
 * Clicking a resource sets the column's filter to "contains" its name.
 */
function ResourcesCell({data, api}: CustomCellRendererProps<Food>) {
	if (!data) return null
	return (
		<ResourceAmounts
			resources={data.resources}
			nameTooltips={false}
			onResourceClick={(resource) =>
				setColumnFilter(api, 'resources', {filterType: 'text', type: 'contains', filter: resource})
			}
		/>
	)
}

interface FoodGridProps {
	data: ValheimFoodData
	/** The biome (tier) of each resource, shown in the Resources column's tooltip. */
	resourceTiers: ResourceTiers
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
	/** Called with the number of rows the grid shows (after its column filters) each time it changes. */
	onShownCountChange?: (count: number) => void
}

export function FoodGrid({
	                         data,
	                         resourceTiers,
	                         foods,
	                         onSelectionChange,
	                         onSelectionLimitReached,
	                         gridRef,
	                         initialFilterModel,
	                         onFilterModelChange,
	                         onShownCountChange,
                         }: FoodGridProps) {
	// Read once, when the grid is ready: later changes to `initialFilterModel` don't touch the grid's filters.
	// (The grid's `initialState` ignores the models of the custom filters in gridFilters.tsx.)
	const [startFilterModel] = useState(initialFilterModel)

	const columnDefs = useMemo<ColDef<Food>[]>(() => {
		// The filter options are the values found in the data.
		const allFoods = Object.values(data.food)
		const tierLabel = (tier: number) => biomeLabel(tier, data.tiers)
		return [
			{
				field: 'name',
				headerName: 'Name',
				headerTooltip: 'Name',
				pinned: 'left',
				lockPinned: true,
				width: 300,
				minWidth: 200,
				cellClass: 'food-name',
				cellRenderer: NameCell,
				tooltipValueGetter: rowSummaryTooltip,
				...filterIconInHeader,
			},
			{
				field: 'tier',
				headerName: 'Biome',
				headerTooltip: 'Biome',
				width: 150,
				valueFormatter: (p) => (p.value ? tierLabel(p.value) : ''),
				...tierFilter(distinct(allFoods, (f) => f.tier).map((tier) => ({label: tierLabel(tier), model: tier}))),
			},
			{
				field: 'stations',
				headerName: 'Stations',
				headerTooltip: 'Stations',
				width: 225,
				cellRenderer: StationsCell,
				// The biomes in the station tooltips are numbered by their position in `tiers`.
				cellRendererParams: {tiers: data.tiers},
				...stationsFilter(allFoods),
			},
			{
				field: 'type',
				headerName: 'Type',
				headerTooltip: 'Type',
				width: 110,
				cellRenderer: TypeCell,
				// The cell shows the type capitalized (see `.food-type-chip` in App.scss), so the filter does too.
				...multiChoiceFilter(distinct(allFoods, (f) => f.type), (f) => f.type, capitalizeWords),
			},
			{
				field: 'starred',
				headerName: '★',
				headerTooltip: 'Starred',
				width: 100,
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
				field: 'hp',
				headerName: 'HP',
				headerTooltip: 'HP',
				width: 100,
				// Coloured like the red / yellow / blue food types (`.stat-*` in App.scss).
				cellClass: 'stat-hp',
				...filterIconInHeader,
			},
			{
				field: 'stamina',
				headerName: 'STA',
				headerTooltip: 'Stamina',
				width: 100,
				cellClass: 'stat-stamina',
				...filterIconInHeader,
			},
			{
				field: 'eitr',
				headerName: 'EITR',
				headerTooltip: 'EITR',
				width: 130,
				cellClass: 'stat-eitr',
				...filterIconInHeader,
			},
			{
				field: 'hpPerSecond',
				headerName: 'HP/s',
				headerTooltip: 'HP per second',
				width: 130,
				...choiceFilter(
					hpPerSecondSteps.map((hps) => ({label: `≥ ${hps}`, model: hps})),
					(food, min) => (food.hpPerSecond ?? 0) >= min,
				),
			},
			{
				field: 'durationInMinutes',
				headerName: 'min',
				headerTooltip: 'Duration in minutes',
				width: 100,
				...choiceFilter(
					durationSteps.map((minutes) => ({label: `≥ ${minutes} min`, model: minutes})),
					(food, min) => food.durationInMinutes >= min,
				),
			},
			{
				colId: 'score',
				headerName: '✽',
				headerTooltip: 'Score: (HP + stamina + eitr) × duration in seconds / 100',
				width: 100,
				cellDataType: 'number',
				filter: 'agNumberColumnFilter',
				...filterIconInHeader,
				valueGetter: (p) => (p.data ? foodScore(p.data) : null),
				valueFormatter: (p) => (p.value == null ? '' : p.value.toLocaleString()),
			},
			{
				colId: 'resources',
				headerName: 'Resources',
				headerTooltip: 'Resources',
				flex: 1,
				minWidth: 250,
				filter: 'agTextColumnFilter',
				...filterIconInHeader,
				sortable: false,
				cellRenderer: ResourcesCell,
				// The text version is still used for filtering and the summary in the name cell's tooltip.
				valueGetter: (p) =>
					Object.entries(p.data?.resources ?? {})
						.map(([resource, amount]) => `${resource} ×${formatAmount(amount)}`)
						.join(', '),
				// The cell's own tooltip: one line per resource (capitalized, like "Askvin Tail"), with its biome.
				tooltipValueGetter: (p) =>
					Object.entries(p.data?.resources ?? {})
						.map(([resource, amount]) => `${capitalizeWords(resource)} ×${formatAmount(amount)}${biomeNote(resource, resourceTiers)}`)
						.join('\n') + '\n\nClick to set this resource a the Resources filter',
			},
		]
	}, [data, resourceTiers])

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
			// Fires after filtering, sorting and new row data, so also when the rows change.
			onModelUpdated={(e) => onShownCountChange?.(e.api.getDisplayedRowCount())}
			postSortRows={sortTiesByName}
			tooltipShowDelay={300}
		/>
	)
}
