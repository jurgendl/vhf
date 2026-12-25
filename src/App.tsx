import {
	Alert,
	AppBar,
	Box,
	Button,
	Chip,
	CircularProgress,
	CssBaseline,
	Dialog,
	DialogActions,
	DialogContent,
	DialogContentText,
	DialogTitle,
	FormControlLabel,
	Snackbar,
	Switch,
	Tab,
	Tabs,
	ThemeProvider,
	Toolbar,
	Tooltip,
	Typography,
	createTheme,
} from '@mui/material'
import type {AgGridReact} from 'ag-grid-react'
import {type CSSProperties, type ReactNode, useEffect, useMemo, useRef, useState} from 'react'
import './App.scss'
import {FoodChart} from './FoodChart.tsx'
import {loadFoodData} from './foodData.ts'
import {FoodGrid} from './FoodGrid.tsx'
import {MAX_SELECTED_FOODS, sortFoods} from './foodStats.ts'
import {FoodSummary} from './FoodSummary.tsx'
import {indexResourceTiers} from './resourceTiers.ts'
import {ResourceFilter} from './ResourceFilter.tsx'
import {clearSettings, loadSettings, saveSettings} from './settings.ts'
import {ThemeModeToggle, type ThemeMode} from './ThemeModeToggle.tsx'
import type {Food, ValheimFoodData} from './types/valheim-food.ts'

type TabName = 'foods' | 'graph' | 'resources'

/** localStorage key that remembers the light/dark choice. */
const THEME_MODE_KEY = 'vhf-theme-mode'

/** The remembered light/dark choice, or else the operating system's preference. */
function initialThemeMode(): ThemeMode {
	const saved = localStorage.getItem(THEME_MODE_KEY)
	if (saved === 'light' || saved === 'dark') return saved
	return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

/** Loads valheim-food.json, showing a spinner meanwhile or an error if it fails, then shows the app. */
function App() {
	const [data, setData] = useState<ValheimFoodData>()
	const [error, setError] = useState<string>()
	const [themeMode, setThemeMode] = useState(initialThemeMode)
	const theme = useMemo(() => createTheme({palette: {mode: themeMode}}), [themeMode])

	useEffect(() => {
		loadFoodData().then(setData, (e: unknown) => setError(String(e)))
	}, [])

	useEffect(() => {
		localStorage.setItem(THEME_MODE_KEY, themeMode)
		// Switches AG Grid's colours (see FoodGrid.tsx) and the dark variants in App.scss.
		document.body.dataset.agThemeMode = themeMode
	}, [themeMode])

	return (
		<ThemeProvider theme={theme}>
			<CssBaseline/>
			{data ? (
				<FoodApp data={data} themeMode={themeMode} onThemeModeChange={setThemeMode}/>
			) : error ? (
				<Alert severity="error" sx={{m: 2}}>{error}</Alert>
			) : (
				<Box sx={{display: 'grid', placeItems: 'center', height: '100%'}}>
					<CircularProgress/>
				</Box>
			)}
		</ThemeProvider>
	)
}

interface FoodAppProps {
	data: ValheimFoodData
	themeMode: ThemeMode
	onThemeModeChange: (mode: ThemeMode) => void
}

/** A tab's name followed by a small pill, e.g. with the number of foods shown. */
function TabLabel({label, pill}: { label: string; pill?: ReactNode }) {
	return (
		<Box component="span" sx={{display: 'inline-flex', alignItems: 'center', gap: 1}}>
			{label}
			{pill}
		</Box>
	)
}

/**
 * A labelled switch placed among the tabs. `Tabs` gives each of its children the props of a tab (`fullWidth`, `indicator`,
 * `selected`, `selectionFollowsFocus`, `onChange`, `textColor` and `value`); a plain `FormControlLabel` would pass them on
 * to its DOM element, which React warns about. So this takes only the props it needs and drops the rest. It is `onToggle`
 * and not `onChange` because `Tabs` overwrites `onChange` with its own handler.
 */
function TabSwitch({label, className, checked, onToggle, style}: {
	label: string
	className: string
	checked: boolean
	onToggle: (checked: boolean) => void
	style?: CSSProperties
}) {
	return (
		<FormControlLabel
			label={label}
			style={style}
			control={<Switch className={className} checked={checked} onChange={(e) => onToggle(e.target.checked)}/>}
		/>
	)
}

/** Pill style for a tab label: a light see-through pill on the top bar, in lower case like the rest of the pills. */
const tabPillSx = {textTransform: 'none', bgcolor: 'rgba(255, 255, 255, 0.2)', color: 'inherit'} as const

function FoodApp({data, themeMode, onThemeModeChange}: FoodAppProps) {
	const [selected, setSelected] = useState<Food[]>([])
	const [tab, setTab] = useState<TabName>('foods')
	const [limitWarningOpen, setLimitWarningOpen] = useState(false)
	const [deselectConfirmOpen, setDeselectConfirmOpen] = useState(false)
	/** The number of rows the Food grid shows, after its column filters; null until the grid has told. */
	const [shownCount, setShownCount] = useState<number | null>(null)
	// The filters, resources and switches start as they were left on the previous visit (see settings.ts).
	const [initialSettings] = useState(loadSettings)
	const [excludedResources, setExcludedResources] = useState<Set<string>>(
		() => new Set(initialSettings.excludedResources),
	)
	const [showMead, setShowMead] = useState(initialSettings.showMead)
	const [showFeast, setShowFeast] = useState(initialSettings.showFeast)
	const gridRef = useRef<AgGridReact<Food>>(null)

	useEffect(() => {
		saveSettings({excludedResources: [...excludedResources], showMead, showFeast})
	}, [excludedResources, showMead, showFeast])

	/** Forgets the remembered settings and goes back to the defaults: no filters, every resource, no meads or feasts, nothing selected. */
	const reset = () => {
		clearSettings()
		setExcludedResources(new Set())
		setShowMead(false)
		setShowFeast(false)
		gridRef.current?.api.setFilterModel(null)
		gridRef.current?.api.deselectAll()
	}

	/** The tier of each resource, for the tooltips of the resources in the Foods grid and the Selection tab. */
	const resourceTiers = useMemo(() => indexResourceTiers(data), [data])

	/** All foods in their initial order: by tier, then type, then name. */
	const sortedFoods = useMemo(() => sortFoods(Object.values(data.food)), [data])

	// Foods of the switched-on types that need none of the unticked resources.
	// The grid drops the others, which also unselects them.
	const typeFoods = useMemo(
		() =>
			sortedFoods.filter(
				(food) => (showMead || food.type !== 'mead') && (showFeast || food.type !== 'feast'),
			),
		[sortedFoods, showMead, showFeast],
	)
	const foods = useMemo(
		() =>
			typeFoods.filter((food) =>
				Object.keys(food.resources).every((resource) => !excludedResources.has(resource)),
			),
		[typeFoods, excludedResources],
	)

	return (
		<>
			<Box className="app">
				<AppBar position="static">
					<Toolbar sx={{gap: 2}}>
						<Typography variant="h6" component="h1">
							Valheim v1 food
						</Typography>
						<Tabs
							value={tab}
							onChange={(_, value: TabName) => setTab(value)}
							indicatorColor="secondary"
							sx={{flexGrow: 1}}
						>
							<Tab value="resources"
							     label={
								     <TabLabel
									     label="Resources"
									     pill={
										     excludedResources.size > 0 && (
											     <Chip size="small"
											           color="secondary"
											           sx={tabPillSx}
											           label={`${excludedResources.size} off`}/>
										     )
									     }
								     />
							     }
							/>
							<Tab value="foods"
							     label={
								     <TabLabel
									     label="Food"
									     pill={
										     shownCount != null && (
											     <Chip size="small"
											           color="secondary"
											           sx={tabPillSx}
											           label={shownCount}
											           title="Number of foods shown"/>
										     )
									     }
								     />
							     }
							/>
							<TabSwitch
								label="Mead"
								className="type-switch-mead"
								checked={showMead}
								onToggle={setShowMead}
								style={{marginLeft: '10px'}}
							/>
							<TabSwitch label="Feast" className="type-switch-feast" checked={showFeast} onToggle={setShowFeast}/>
							<Tab value="graph"
							     label={
								     <TabLabel
									     label="Selection"
									     pill={
										     <Chip size="small"
										           label={`${selected.length} of ${MAX_SELECTED_FOODS}`}
										           color="secondary"
										           sx={{textTransform: 'none'}}
											       // Clicking asks to unselect all foods (only when some are selected), without switching tabs.
											       onClick={
												       selected.length > 0
													       ? (e) => {
														       e.stopPropagation()
														       setDeselectConfirmOpen(true)
													       }
													       : undefined
											       }
											       title={selected.length > 0 ? 'Deselect all foods' : 'Number of foods selected'}
										     />
									     }
								     />
							     }
							/>
						</Tabs>
						<Tooltip
							title="Clear the filters, tick every resource, switch off Mead and Feast and deselect all foods (saved resource selections are kept)">
							<Button color="inherit" onClick={reset}>Reset</Button>
						</Tooltip>
						<ThemeModeToggle mode={themeMode} onChange={onThemeModeChange}/>
					</Toolbar>
				</AppBar>

				{/* Only hidden, not unmounted, so the grid keeps its selection, sorting and filters. */}
				<Box className="app-grid" hidden={tab !== 'foods'}>
					<FoodGrid
						data={data}
						resourceTiers={resourceTiers}
						foods={foods}
						onSelectionChange={setSelected}
						onSelectionLimitReached={() => setLimitWarningOpen(true)}
						gridRef={gridRef}
						initialFilterModel={initialSettings.filterModel}
						onFilterModelChange={(filterModel) => saveSettings({filterModel})}
						onShownCountChange={setShownCount}
					/>
				</Box>

				{tab === 'graph' && (
					<Box className="app-page">
						{selected.length === 0 ? (
							<Alert severity="info">
								Select up to {MAX_SELECTED_FOODS} foods in the Foods tab to see their combined stats.
							</Alert>
						) : (
							<>
								<FoodChart foods={selected}/>
								<FoodSummary foods={selected} tiers={data.tiers} resourceTiers={resourceTiers}/>
							</>
						)}
					</Box>
				)}

				{tab === 'resources' && (
					<Box className="app-page">
						<ResourceFilter
							data={data}
							foods={typeFoods}
							excluded={excludedResources}
							onExcludedChange={setExcludedResources}
						/>
					</Box>
				)}
			</Box>

			<Snackbar
				open={limitWarningOpen}
				autoHideDuration={4000}
				onClose={() => setLimitWarningOpen(false)}
				anchorOrigin={{vertical: 'bottom', horizontal: 'center'}}
			>
				<Alert severity="warning" variant="filled" onClose={() => setLimitWarningOpen(false)}>
					You can select up to {MAX_SELECTED_FOODS} foods. Untick one first.
				</Alert>
			</Snackbar>

			<Dialog open={deselectConfirmOpen} onClose={() => setDeselectConfirmOpen(false)}>
				<DialogTitle>Deselect all foods?</DialogTitle>
				<DialogContent>
					<DialogContentText sx={{textTransform: 'capitalize'}}>
						{selected.map((food) => food.name).join(', ')}
					</DialogContentText>
				</DialogContent>
				<DialogActions>
					<Button onClick={() => setDeselectConfirmOpen(false)}>Cancel</Button>
					<Button
						variant="contained"
						autoFocus
						onClick={() => {
							gridRef.current?.api.deselectAll()
							setDeselectConfirmOpen(false)
						}}
					>
						Deselect
					</Button>
				</DialogActions>
			</Dialog>
		</>
	)
}

export default App
