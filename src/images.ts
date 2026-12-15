// Vite bundles every image at build time and gives back its URL; each file is named after a food or resource.
const files = import.meta.glob<string>('./assets/images/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
})

const urlsByName = new Map(
  Object.entries(files).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1, -'.png'.length), url]),
)

/** URL of the image for a food or resource name, or `undefined` if there is none. */
export function imageUrl(name: string): string | undefined {
  return urlsByName.get(name)
}
