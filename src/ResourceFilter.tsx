import {Box, Button, Checkbox, FormControlLabel, Paper, Typography} from '@mui/material'
import {useMemo} from 'react'
import {ItemImage} from './ItemImage.tsx'
import type {ValheimFoodData} from './types/valheim-food.ts'

interface ResourceFilterProps {
	data: ValheimFoodData
	/** Resources that are unticked: foods needing any of them are hidden. */
	excluded: ReadonlySet<string>
	onExcludedChange: (excluded: Set<string>) => void
}

/** A checkbox per resource, grouped per biome in `resourceTiers` order. */
export function ResourceFilter({data, excluded, onExcludedChange}: ResourceFilterProps) {
	/** How many foods use each resource. */
	const usage = useMemo(() => {
		const counts = new Map<string, number>()
		for (const food of Object.values(data.food)) {
			for (const resource of Object.keys(food.resources)) {
				counts.set(resource, (counts.get(resource) ?? 0) + 1)
			}
		}
		return counts
	}, [data])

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
						<Box className="resource-options">
							{resources.map((resource) => (
								<FormControlLabel
									key={resource}
									control={
										<Checkbox
											checked={!excluded.has(resource)}
											onChange={(e) => toggle([resource], e.target.checked)}
										/>
									}
									label={
										<span className="resource-option">
                      <ItemImage name={resource} />
                      <span className="food-name">{resource}</span>
                      <Typography
						  component="span"
						  variant="body2"
						  color="text.secondary"
						  sx={{whiteSpace: 'nowrap'}}
					  >
                        ({usage.get(resource)} {usage.get(resource) === 1 ? 'food' : 'foods'})
                      </Typography>
                    </span>
									}
								/>
							))}
						</Box>
					</Paper>
				)
			})}
		</Box>
	)
}
