import {
  Box,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material'
import { formatNumber, totalResources, totalStats } from './foodStats.ts'
import { ItemImage } from './ItemImage.tsx'
import type { Food } from './types/valheim-food.ts'

const statColumns = [
  { key: 'hp', label: 'HP' },
  { key: 'stamina', label: 'Stamina' },
  { key: 'eitr', label: 'Eitr' },
  { key: 'hpPerSecond', label: 'HP / sec' },
] as const

/** Shortest to longest duration, e.g. "20–30", or just "30" if they're all the same. */
function durationRange(foods: readonly Food[]): string {
  const durations = foods.map((f) => f.durationInMinutes)
  const min = Math.min(...durations)
  const max = Math.max(...durations)
  return min === max ? String(min) : `${min}–${max}`
}

/** Stats per food with their total, and the summed resources needed to cook them all. */
export function FoodSummary({ foods }: { foods: readonly Food[] }) {
  const total = totalStats(foods)
  const resources = totalResources(foods)

  return (
    <Box sx={{ display: 'grid', gap: 3 }}>
      <section>
        <Typography variant="h6" component="h2" gutterBottom>
          Stats
        </Typography>
        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Food</TableCell>
                {statColumns.map((c) => (
                  <TableCell key={c.key} align="right">
                    {c.label}
                  </TableCell>
                ))}
                <TableCell align="right">Duration (min)</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {foods.map((food) => (
                <TableRow key={food.name}>
                  <TableCell>
                    <span className="name-cell food-name">
                      <ItemImage name={food.name} />
                      {food.name}
                    </span>
                  </TableCell>
                  {statColumns.map((c) => (
                    <TableCell key={c.key} align="right">
                      {food[c.key] ?? ''}
                    </TableCell>
                  ))}
                  <TableCell align="right">{food.durationInMinutes}</TableCell>
                </TableRow>
              ))}
              <TableRow className="summary-total">
                <TableCell>Total</TableCell>
                {statColumns.map((c) => (
                  <TableCell key={c.key} align="right">
                    {formatNumber(total[c.key])}
                  </TableCell>
                ))}
                {/* Stats only add up while every food lasts; after that the shorter ones have worn off. */}
                <TableCell align="right">{durationRange(foods)}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </TableContainer>
      </section>

      <section>
        <Typography variant="h6" component="h2" gutterBottom>
          Resources
        </Typography>
        <Box className="summary-resources">
          {resources.map(([resource, amount]) => (
            <Paper key={resource} variant="outlined" className="summary-resource">
              <ItemImage name={resource} />
              <span className="food-name">{resource}</span>
              <strong>×{formatNumber(amount)}</strong>
            </Paper>
          ))}
        </Box>
      </section>
    </Box>
  )
}
