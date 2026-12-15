import { imageUrl } from './images.ts'

/** Image of a food or resource, or nothing if there is no image for that name. */
export function ItemImage({ name }: { name: string }) {
  const url = imageUrl(name)
  return url ? <img className="item-image" src={url} alt={name} /> : null
}
