import {formatNumber} from './foodStats.ts'
import {imageUrl} from './images.ts'

/** Image of a food or resource, or nothing if there is no image for that name. */
export function ItemImage({name}: { name: string }) {
	const url = imageUrl(name)
	return url ? <img className="item-image" src={url} alt={name} /> : null
}

/** One image plus amount (rounded to 2 decimals) per resource, e.g. in the Foods grid and the Graph tab's stats table; the name shows on hover. */
export function ResourceAmounts({resources}: { resources: Readonly<Record<string, number>> }) {
	return (
		<span className="resources-cell">
			{Object.entries(resources).map(([resource, amount]) => (
				<span key={resource} className="resource" title={resource}>
					<ItemImage name={resource}/>×{formatNumber(amount)}
				</span>
			))}
		</span>
	)
}
