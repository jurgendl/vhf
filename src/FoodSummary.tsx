import {
	Box,
	Chip,
	Paper,
	Table,
	TableBody,
	TableCell,
	TableContainer,
	TableFooter,
	TableHead,
	TableRow,
	Typography,
} from '@mui/material'
import {foodScore, formatNumber, requiredStations, totalResources, totalStats} from './foodStats.ts'
import {ItemImage} from './ItemImage.tsx'
import type {Food} from './types/valheim-food.ts'

const statColumns = [
	{key: 'hp', label: 'HP'},
	{key: 'stamina', label: 'Stamina'},
	{key: 'eitr', label: 'Eitr'},
	{key: 'hpPerSecond', label: 'HP / sec'},
] as const

/** Shortest to longest duration, e.g. "20–30", or just "30" if they're all the same. */
function durationRange(foods: readonly Food[]): string {
	const durations = foods.map((f) => f.durationInMinutes)
	const min = Math.min(...durations)
	const max = Math.max(...durations)
	return min === max ? String(min) : `${min}–${max}`
}

/** Sum of the foods' scores (see `foodScore`), or '' if none has one. */
function totalScore(foods: readonly Food[]): string {
	const scores = foods.map(foodScore).filter((s) => s != null)
	return scores.length === 0 ? '' : scores.reduce((a, b) => a + b, 0).toLocaleString()
}

/** Stats per food with their total, and the summed resources and the stations needed to cook them all. */
export function FoodSummary({foods}: { foods: readonly Food[] }) {
	const total = totalStats(foods)
	const resources = totalResources(foods)
	const stations = requiredStations(foods)

	return (
		<Box sx={{display: 'grid', gap: 3}}>
			<section>
				<Typography variant="h6" component="h2" gutterBottom>
					Stats
				</Typography>
				<TableContainer component={Paper} variant="outlined" className="summary-table">
					<Table size="small">
						<TableHead>
							<TableRow>
								<TableCell>Food</TableCell>
								<TableCell>Type</TableCell>
								{statColumns.map((c) => (
									<TableCell key={c.key} align="right">
										{c.label}
									</TableCell>
								))}
								<TableCell align="right">Duration (min)</TableCell>
								<TableCell align="right">Score</TableCell>
							</TableRow>
						</TableHead>
						<TableBody>
							{foods.map((food) => (
								<TableRow key={food.name} hover>
									<TableCell>
                    <span className="name-cell food-name">
                      <ItemImage name={food.name} />
						{food.name}
                    </span>
									</TableCell>
									<TableCell>
										<span className={`food-type-chip food-type-${food.type}`}>{food.type}</span>
									</TableCell>
									{statColumns.map((c) => (
										<TableCell key={c.key} align="right">
											{food[c.key] ?? ''}
										</TableCell>
									))}
									<TableCell align="right">{food.durationInMinutes}</TableCell>
									<TableCell align="right">{foodScore(food)?.toLocaleString() ?? ''}</TableCell>
								</TableRow>
							))}
						</TableBody>
						{/* The total row is styled like the header (see .summary-table in App.scss). */}
						<TableFooter>
							<TableRow>
								<TableCell component="th" scope="row" colSpan={2}>Total</TableCell>
								{statColumns.map((c) => (
									<TableCell key={c.key} component="th" align="right">
										{formatNumber(total[c.key])}
									</TableCell>
								))}
								{/* Stats only add up while every food lasts; after that the shorter ones have worn off. */}
								<TableCell component="th" align="right">{durationRange(foods)}</TableCell>
								<TableCell component="th" align="right">{totalScore(foods)}</TableCell>
							</TableRow>
						</TableFooter>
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

			<section>
				<Typography variant="h6" component="h2" gutterBottom>
					Stations
				</Typography>
				{stations.length === 0 ? (
					<Typography color="text.secondary">No station needed: these are all gathered.</Typography>
				) : (
					<Box className="summary-resources">
						{stations.map((station) => (
							<Chip key={station} label={station} variant="outlined" className="food-name" />
						))}
					</Box>
				)}
			</section>
		</Box>
	)
}
