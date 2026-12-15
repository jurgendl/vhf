import {
	Alert,
	AppBar,
	Box,
	Chip,
	CircularProgress,
	CssBaseline,
	FormControlLabel,
	Snackbar,
	Switch,
	Tab,
	Tabs,
	ThemeProvider,
	Toolbar,
	Typography,
	createTheme,
} from '@mui/material'
import {useEffect, useMemo, useState} from 'react'
import './App.scss'
import {FoodChart} from './FoodChart.tsx'
import {loadFoodData} from './foodData.ts'
import {FoodGrid} from './FoodGrid.tsx'
import {MAX_SELECTED_FOODS} from './foodStats.ts'
import {FoodSummary} from './FoodSummary.tsx'
import {ResourceFilter} from './ResourceFilter.tsx'
import type {Food, ValheimFoodData} from './types/valheim-food.ts'

const theme = createTheme()

type TabName = 'foods' | 'graph' | 'resources'

/** Loads valheim-food.json, showing a spinner meanwhile or an error if it fails, then shows the app. */
function App() {
	const [data, setData] = useState<ValheimFoodData>()
	const [error, setError] = useState<string>()

	useEffect(() => {
		loadFoodData().then(setData, (e: unknown) => setError(String(e)))
	}, [])

	return (
		<ThemeProvider theme={theme}>
			<CssBaseline />
			{data ? (
				<FoodApp data={data} />
			) : error ? (
				<Alert severity="error" sx={{m: 2}}>{error}</Alert>
			) : (
				<Box sx={{display: 'grid', placeItems: 'center', height: '100%'}}>
					<CircularProgress />
				</Box>
			)}
		</ThemeProvider>
	)
}

function FoodApp({data}: {data: ValheimFoodData}) {
	const [selected, setSelected] = useState<Food[]>([])
	const [tab, setTab] = useState<TabName>('foods')
	const [limitWarningOpen, setLimitWarningOpen] = useState(false)
	const [excludedResources, setExcludedResources] = useState<Set<string>>(() => new Set())
	const [showMead, setShowMead] = useState(false)
	const [showFeast, setShowFeast] = useState(false)

	// Foods of the switched-on types that need none of the unticked resources.
	// The grid drops the others, which also unselects them.
	const typeFoods = useMemo(
		() =>
			Object.values(data.food).filter(
				(food) => (showMead || food.type !== 'mead') && (showFeast || food.type !== 'feast'),
			),
		[data, showMead, showFeast],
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
							Valheim food
						</Typography>
						<Tabs
							value={tab}
							onChange={(_, value: TabName) => setTab(value)}
							textColor="inherit"
							indicatorColor="secondary"
							sx={{flexGrow: 1}}
						>
							<Tab value="resources"
								 label={
									 excludedResources.size === 0
										 ? 'Resources'
										 : `Resources (${excludedResources.size} off)`
								 }
							/>
							<Tab value="foods"
								 label="Foods" />
							<Tab value="graph"
								 label="Graph" />
						</Tabs>
						<FormControlLabel
							label="Mead"
							control={
								<Switch
									color="secondary"
									checked={showMead}
									onChange={(e) => setShowMead(e.target.checked)}
								/>
							}
						/>
						<FormControlLabel
							label="Feast"
							control={
								<Switch
									color="secondary"
									checked={showFeast}
									onChange={(e) => setShowFeast(e.target.checked)}
								/>
							}
						/>
						<Chip
							label={`${selected.length} of ${MAX_SELECTED_FOODS} selected`}
							color="secondary"
							size="small"
						/>
					</Toolbar>
				</AppBar>

				{/* Only hidden, not unmounted, so the grid keeps its selection, sorting and filters. */}
				<Box className="app-grid" hidden={tab !== 'foods'}>
					<FoodGrid
						data={data}
						foods={foods}
						onSelectionChange={setSelected}
						onSelectionLimitReached={() => setLimitWarningOpen(true)}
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
								<FoodChart foods={selected} />
								<FoodSummary foods={selected} />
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
		</>
	)
}

export default App
