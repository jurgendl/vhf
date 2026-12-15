import {
  Alert,
  AppBar,
  Box,
  Chip,
  CssBaseline,
  Snackbar,
  Tab,
  Tabs,
  ThemeProvider,
  Toolbar,
  Typography,
  createTheme,
} from '@mui/material'
import { useState } from 'react'
import './App.scss'
import raw from './assets/valheim-food.json'
import { FoodChart } from './FoodChart.tsx'
import { FoodGrid } from './FoodGrid.tsx'
import { MAX_SELECTED_FOODS } from './foodStats.ts'
import { FoodSummary } from './FoodSummary.tsx'
import type { Food, ValheimFoodData } from './types/valheim-food.ts'

// The JSON never changes, so a one-time cast to the stricter type is safe.
const data = raw as unknown as ValheimFoodData

const theme = createTheme()

type TabName = 'foods' | 'graph'

function App() {
  const [selected, setSelected] = useState<Food[]>([])
  const [tab, setTab] = useState<TabName>('foods')
  const [limitWarningOpen, setLimitWarningOpen] = useState(false)

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Box className="app">
        <AppBar position="static">
          <Toolbar sx={{ gap: 2 }}>
            <Typography variant="h6" component="h1">
              Valheim food
            </Typography>
            <Tabs
              value={tab}
              onChange={(_, value: TabName) => setTab(value)}
              textColor="inherit"
              indicatorColor="secondary"
              sx={{ flexGrow: 1 }}
            >
              <Tab value="foods" label="Foods" />
              <Tab value="graph" label="Graph" />
            </Tabs>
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
            onSelectionChange={setSelected}
            onSelectionLimitReached={() => setLimitWarningOpen(true)}
          />
        </Box>

        {tab === 'graph' && (
          <Box className="app-graph">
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
      </Box>

      <Snackbar
        open={limitWarningOpen}
        autoHideDuration={4000}
        onClose={() => setLimitWarningOpen(false)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity="warning" variant="filled" onClose={() => setLimitWarningOpen(false)}>
          You can select up to {MAX_SELECTED_FOODS} foods. Untick one first.
        </Alert>
      </Snackbar>
    </ThemeProvider>
  )
}

export default App
