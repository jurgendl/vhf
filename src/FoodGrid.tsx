import {
  AllCommunityModule,
  ModuleRegistry,
  themeMaterial,
  type ColDef,
  type RowSelectedEvent,
  type RowSelectionOptions,
  type SelectionChangedEvent,
} from 'ag-grid-community'
import { AgGridReact, type CustomCellRendererProps } from 'ag-grid-react'
import { useMemo } from 'react'
import { MAX_SELECTED_FOODS, isCombinable } from './foodStats.ts'
import { ItemImage } from './ItemImage.tsx'
import type { Food, FoodType, ValheimFoodData } from './types/valheim-food.ts'

// Registers every free (Community) grid feature; swap for individual modules to shrink the bundle.
ModuleRegistry.registerModules([AllCommunityModule])

const gridTheme = themeMaterial.withParams({
  fontFamily: 'inherit',
  headerFontWeight: 600,
})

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
function NameCell({ data }: CustomCellRendererProps<Food>) {
  if (!data) return null
  return (
    <span className="name-cell">
      <ItemImage name={data.name} />
      <span className="name-text">
        {data.starred && '★ '}
        {data.name}
      </span>
    </span>
  )
}

/** One image plus amount per resource; the names are in the cell's tooltip. */
function ResourcesCell({ data }: CustomCellRendererProps<Food>) {
  if (!data) return null
  return (
    <span className="resources-cell">
      {Object.entries(data.resources).map(([resource, amount]) => (
        <span key={resource} className="resource">
          <ItemImage name={resource} />×{amount}
        </span>
      ))}
    </span>
  )
}

interface FoodGridProps {
  data: ValheimFoodData
  onSelectionChange?: (selected: Food[]) => void
  /** Called when a row is ticked while `MAX_SELECTED_FOODS` rows are already selected; that row is unticked again. */
  onSelectionLimitReached?: () => void
}

export function FoodGrid({ data, onSelectionChange, onSelectionLimitReached }: FoodGridProps) {
  const rowData = useMemo(() => Object.values(data.food), [data])

  const columnDefs = useMemo<ColDef<Food>[]>(
    () => [
      {
        field: 'name',
        pinned: 'left',
        lockPinned: true,
        width: 330,
        minWidth: 200,
        cellClass: 'food-name',
        cellRenderer: NameCell,
      },
      {
        field: 'tier',
        width: 160,
        filter: 'agNumberColumnFilter',
        valueFormatter: (p) => (p.value ? `${p.value} · ${data.tiers[p.value - 1]}` : ''),
      },
      { field: 'type', width: 120, cellClassRules: foodTypeClassRules },
      { field: 'starred', width: 110 },
      { field: 'hp', headerName: 'HP', width: 100 },
      { field: 'stamina', width: 110 },
      { field: 'eitr', width: 100, cellClassRules: { 'has-eitr': (p) => p.value != null } },
      { field: 'hpPerSecond', headerName: 'HP / sec', width: 110 },
      { field: 'durationInMinutes', headerName: 'Duration (min)', width: 140 },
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
    ],
    [data],
  )

  return (
    <AgGridReact<Food>
      theme={gridTheme}
      rowData={rowData}
      columnDefs={columnDefs}
      defaultColDef={defaultColDef}
      rowSelection={rowSelection}
      selectionColumnDef={{ pinned: 'left', lockPinned: true }}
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
