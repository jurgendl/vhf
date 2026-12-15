import {Box, Button, Checkbox, FormControlLabel, Paper, Typography} from '@mui/material'
import {useMemo} from 'react'
import {ItemImage} from './ItemImage.tsx'
import type {Food, ValheimFoodData} from './types/valheim-food.ts'

interface ResourceFilterProps {
	data: ValheimFoodData
	/** Foods of the switched-on types (Mead/Feast); the counts per resource are taken from these. */
	foods: readonly Food[]
	/** Resources that are unticked: foods needing any of them are hidden. */
	excluded: ReadonlySet<string>
	onExcludedChange: (excluded: Set<string>) => void
}

/** A checkbox per resource, grouped per biome in `resourceTiers` order. */
export function ResourceFilter({data, foods, excluded, onExcludedChange}: ResourceFilterProps) {
	/** How many foods use each resource, over `foods`. */
	const countUsage = (list: readonly Food[]) => {
		const counts = new Map<string, number>()
		for (const food of list) {
			for (const resource of Object.keys(food.resources)) {
				counts.set(resource, (counts.get(resource) ?? 0) + 1)
			}
		}
		return counts
	}
	// Every resource any food uses stays listed (with 0 when only switched-off types use it),
	// so the list doesn't jump around when Mead/Feast is switched.
	const usage = useMemo(() => countUsage(Object.values(data.food)), [data])
	const shownUsage = useMemo(() => countUsage(foods), [foods])

	/** Ticks (`included`) or unticks every resource in `resources`. */
	const toggle = (resources: readonly string[], included: boolean) => {
		const next = new Set(excluded)
		for (const resource of resources) {
			if (included) next.delete(resource)
			else next.add(resource)
		}
		onExcludedChange(next)
	}

	return (
		<Box sx={{display: 'grid', gap: 2}}>
			<Box sx={{display: 'flex', alignItems: 'center', gap: 1}}>
				<Typography sx={{flexGrow: 1}}>
					Untick a resource to hide every food that needs it.
				</Typography>
				<Button onClick={() => onExcludedChange(new Set())}>Select all</Button>
				<Button onClick={() => onExcludedChange(new Set(usage.keys()))}>Deselect all</Button>
			</Box>

			{data.tiers.map((tier, i) => {
				const resources = data.resourceTiers[i].filter((r) => usage.has(r))
				if (resources.length === 0) return null
				const tickedCount = resources.filter((r) => !excluded.has(r)).length
				const allTicked = tickedCount === resources.length
				return (
					<Paper key={tier} variant="outlined" component="section" sx={{p: 2}}>
						{/* Clicking the title ticks the whole biome, or unticks it when it's already fully ticked. */}
						<FormControlLabel
							sx={{mb: 1}}
							control={
								<Checkbox
									checked={allTicked}
									indeterminate={tickedCount > 0 && !allTicked}
									onChange={() => toggle(resources, !allTicked)}
								/>
							}
							label={
								<Typography variant="h6" component="h2" className="food-name">
									{i + 1} · {tier}
								</Typography>
							}
						/>
						{/* Each resource is an outlined pill like in the Graph tab's resources; unticked ones are dimmed. */}
						<Box className="summary-resources">
							{resources.map((resource) => {
								const count = shownUsage.get(resource) ?? 0
								const ticked = !excluded.has(resource)
								return (
									<Paper
										key={resource}
										variant="outlined"
										component="label"
										className={`summary-resource resource-option${ticked ? '' : ' resource-option-off'}`}
									>
										<Checkbox
											size="small"
											checked={ticked}
											onChange={(e) => toggle([resource], e.target.checked)}
										/>
										<ItemImage name={resource}/>
										<span className="food-name">{resource}</span>
										<Typography
											component="span"
											variant="body2"
											color="text.secondary"
											sx={{whiteSpace: 'nowrap'}}
										>
											({count} {count === 1 ? 'food' : 'foods'})
										</Typography>
									</Paper>
								)
							})}
						</Box>
					</Paper>
				)
			})}
		</Box>
	)
}
