import {Tooltip} from '@mui/material'
import {Fragment} from 'react'
import {capitalizeWords, formatAmount} from './foodStats.ts'
import {imageUrl} from './images.ts'
import {biomeNote, type ResourceTiers} from './resourceTiers.ts'

/** Image of a food or resource, or nothing if there is no image for that name. */
export function ItemImage({name}: { name: string }) {
	const url = imageUrl(name)
	return url ? <img className="item-image" src={url} alt={name}/> : null
}

/**
 * One image plus amount (rounded to 1 decimal, see formatAmount) per resource, e.g. in the Foods grid and the Graph tab's stats table;
 * the name shows on hover (in the same gray tooltip as the station pills, see StationTooltip.tsx) unless `nameTooltips`
 * is false (e.g. when the cell has a tooltip of its own), followed by the resource's biome when `resourceTiers` is given.
 * With `onResourceClick`, each resource can be clicked (e.g. to filter on it).
 */
export function ResourceAmounts({resources, nameTooltips = true, resourceTiers, onResourceClick}: {
	resources: Readonly<Record<string, number>>
	nameTooltips?: boolean
	resourceTiers?: ResourceTiers
	onResourceClick?: (resource: string) => void
}) {
	return (
		<span className="resources-cell">
			{Object.entries(resources).map(([resource, amount]: [string, number]) => {
				const item = (
					<span
						className={onResourceClick ? 'resource resource-clickable' : 'resource'}
						onClick={onResourceClick && (() => onResourceClick(resource))}
					>
						<ItemImage name={resource}/>×{formatAmount(amount)}
					</span>
				)
				return nameTooltips ? (
					<Tooltip key={resource} title={capitalizeWords(resource) + biomeNote(resource, resourceTiers)} enterDelay={300} arrow>
						{item}
					</Tooltip>
				) : (
					// No wrapper: the cell has a tooltip of its own.
					<Fragment key={resource}>{item}</Fragment>
				)
			})}
		</span>
	)
}
