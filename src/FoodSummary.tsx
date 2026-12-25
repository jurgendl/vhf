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
	Tooltip,
	Typography,
} from '@mui/material'
import {foodScore, formatAmount, formatNumber, requiredStations, totalResources, totalStats} from './foodStats.ts'
import {ItemImage, ResourceAmounts} from './ItemImage.tsx'
import {biomeLabel, type ResourceTiers} from './resourceTiers.ts'
import {StationTooltip} from './StationTooltip.tsx'
import type {Food} from './types/valheim-food.ts'

// `className` colours the value like in the Foods grid (`.stat-*` in App.scss).
const statColumns = [
	{key: 'hp', label: 'HP', className: 'stat-hp'},
	{key: 'stamina', label: 'Stamina', className: 'stat-stamina'},
	{key: 'eitr', label: 'Eitr', className: 'stat-eitr'},
	{key: 'hpPerSecond', label: 'HP / sec', className: undefined},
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

interface FoodSummaryProps {
	foods: readonly Food[]
	/** Biome names per tier, `tiers[tier - 1]`. */
	tiers: readonly string[]
	/** The biome (tier) of each resource, shown in the resources' tooltips and after their names under Resources. */
	resourceTiers: ResourceTiers
}

/**
 * Stats per food with their total, and the summed resources and the stations needed to cook them all.
 * The total row shows the highest tier: the biome you need to have reached to make them all.
 */
export function FoodSummary({foods, tiers, resourceTiers}: FoodSummaryProps) {
	const tierLabel = (tier: number) => biomeLabel(tier, tiers)
	const maxTier = Math.max(...foods.map((f) => f.tier))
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
								<TableCell>Biome</TableCell>
								{statColumns.map((c) => (
									<TableCell key={c.key} align="right">
										{c.label}
									</TableCell>
								))}
								<TableCell align="right">Duration (min)</TableCell>
								<TableCell align="right">Score</TableCell>
								<TableCell>Resources</TableCell>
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
									<TableCell className="food-name">{tierLabel(food.tier)}</TableCell>
									{statColumns.map((c) => (
										<TableCell key={c.key} align="right" className={c.className}>
											{food[c.key] ?? ''}
										</TableCell>
									))}
									<TableCell align="right">{food.durationInMinutes}</TableCell>
									<TableCell align="right">{foodScore(food)?.toLocaleString() ?? ''}</TableCell>
									<TableCell><ResourceAmounts resources={food.resources} resourceTiers={resourceTiers}/></TableCell>
								</TableRow>
							))}
						</TableBody>
						{/* The total row is styled like the header (see .summary-table in App.scss). */}
						<TableFooter>
							<TableRow>
								<TableCell component="th" scope="row" colSpan={2}>Total</TableCell>
								<Tooltip title="Highest biome" enterDelay={300} arrow>
										<TableCell component="th" className="food-name">{tierLabel(maxTier)}</TableCell>
									</Tooltip>
								{statColumns.map((c) => (
									<TableCell key={c.key} component="th" align="right" className={c.className}>
										{formatNumber(total[c.key])}
									</TableCell>
								))}
								{/* Stats only add up while every food lasts; after that the shorter ones have worn off. */}
								<TableCell component="th" align="right">{durationRange(foods)}</TableCell>
								<TableCell component="th" align="right">{totalScore(foods)}</TableCell>
								{/* All resources together, the same as under Resources below. */}
								<TableCell component="th">
									<ResourceAmounts resources={Object.fromEntries(resources)} resourceTiers={resourceTiers}/>
								</TableCell>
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
							{/* The resource's biome between brackets, e.g. "(Biome: Plains (5))"; nothing for a resource that isn't in `resourceTiers`. */}
							{resourceTiers.has(resource) && <span>(Biome: {resourceTiers.get(resource)?.label})</span>}
							<strong>×{formatAmount(amount)}</strong>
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
						{/* Hovering a station tells where it comes from (see stationInfo.ts). */}
						{stations.map((station) => (
							<StationTooltip key={station} station={station} tiers={tiers}>
								<Chip label={station} variant="outlined" className="food-name" />
							</StationTooltip>
						))}
					</Box>
				)}
			</section>
		</Box>
	)
}
