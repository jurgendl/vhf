import {Box, Button, Checkbox, FormControlLabel, Paper, Tooltip, Typography} from '@mui/material'
import {useMemo} from 'react'
import {ItemImage} from './ItemImage.tsx'
import {biomeLabel} from './resourceTiers.ts'
import {ResourcePresets} from './ResourcePresets.tsx'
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
	/** The foods in `list` that use each resource. */
	const foodsPerResource = (list: readonly Food[]) => {
		const usedBy = new Map<string, Food[]>()
		for (const food of list) {
			for (const resource of Object.keys(food.resources)) {
				usedBy.set(resource, [...(usedBy.get(resource) ?? []), food])
			}
		}
		return usedBy
	}
	// Every resource any food uses stays listed (with 0 when only switched-off types use it),
	// so the list doesn't jump around when Mead/Feast is switched.
	const usage = useMemo(() => foodsPerResource(Object.values(data.food)), [data])
	/** The foods of the switched-on types per resource: their count is shown, their names on hover. */
	const shownUsage = useMemo(() => foodsPerResource(foods), [foods])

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
				<ResourcePresets excluded={excluded} onExcludedChange={onExcludedChange}/>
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
									{biomeLabel(i + 1, data.tiers)}
								</Typography>
							}
						/>
						{/* Each resource is an outlined pill like in the Graph tab's resources; unticked ones are dimmed. */}
						<Box className="summary-resources">
							{resources.map((resource) => {
								const usedBy = shownUsage.get(resource) ?? []
								const count = usedBy.length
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
										{/* Hovering the count lists the foods, one per line (no tooltip when there are none). */}
										<Tooltip
											title={usedBy.map((food) => food.name).join('\n')}
											slotProps={{tooltip: {sx: {whiteSpace: 'pre-line', textTransform: 'capitalize'}}}}
										>
											<Typography
												component="span"
												variant="body2"
												color="text.secondary"
												sx={{whiteSpace: 'nowrap'}}
											>
												({count} {count === 1 ? 'food' : 'food'})
											</Typography>
										</Tooltip>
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
