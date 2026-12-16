import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/** Prefix for the built page and its JS/CSS bundles, e.g. dist/vhf-index.html, dist/assets/vhf-index-<hash>.js. */
const PREFIX = 'vhf-'

/**
 * Whether `filePath` is one of the food/resource images in src/assets/images.
 * The path can be absolute or relative to the project (`src/assets/images/…`), with / or \.
 */
function isFoodImage(filePath: string): boolean {
  return /(^|\/)src\/assets\/images\//.test(filePath.replaceAll('\\', '/'))
}

/** Whether `filePath` is src/assets/valheim-food.json, which the app downloads at runtime (see src/foodData.ts). */
function isFoodData(filePath: string): boolean {
  return /(^|\/)src\/assets\/valheim-food\.json$/.test(filePath.replaceAll('\\', '/'))
}

/** Files the deployed server can update or reuse: they keep their own name and are never embedded in the JS. */
function isReplaceable(filePath: string): boolean {
  return isFoodImage(filePath) || isFoodData(filePath)
}

/** Renames the built index.html to `<PREFIX>index.html`; runs after Vite has written the page. */
function prefixIndexHtml(): Plugin {
  return {
    name: 'prefix-index-html',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      const page = bundle['index.html']
      if (page?.type !== 'asset') return
      delete bundle['index.html']
      this.emitFile({ type: 'asset', fileName: `${PREFIX}index.html`, source: page.source })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), prefixIndexHtml()],
  // Relative paths (./assets/…) in the built page and JS instead of /assets/…, so the app also
  // works when deployed in a subfolder instead of at the root of the server.
  base: './',
  build: {
    // Every image and the JSON become files in dist, even small ones, which Vite would otherwise embed in the JS.
    assetsInlineLimit: (filePath) => (isReplaceable(filePath) ? false : undefined),
    rolldownOptions: {
      output: {
        entryFileNames: `assets/${PREFIX}[name]-[hash].js`,
        chunkFileNames: `assets/${PREFIX}[name]-[hash].js`,
        // The libraries go into their own files, apart from the app's code, so browsers keep them cached
        // across app updates. The hash is a hash of the file's content, which only holds the parts of a
        // library the app uses (tree-shaking): it changes when a library's version changes, or when the
        // app starts (or stops) using a part of it, e.g. a new MUI component or AG Grid export.
        // A module goes to the matching group with the highest priority, together with the modules it
        // imports that no higher group took: so vendor-charts also holds the parts of @mui/material,
        // @mui/system and emotion that the charts use. `vendor` takes the rest.
        codeSplitting: {
          groups: [
            { name: 'vendor-react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/, priority: 40 },
            { name: 'vendor-ag-grid', test: /node_modules[\\/](ag-grid-[^\\/]+|ag-stack)[\\/]/, priority: 30 },
            { name: 'vendor-charts', test: /node_modules[\\/](@mui[\\/]x-[^\\/]+|d3-[^\\/]+)[\\/]/, priority: 20 },
            { name: 'vendor', test: /node_modules[\\/]/, priority: 10 },
          ],
        },
        // Images and the JSON keep their source name and folder (assets/images/<name>.png and
        // assets/valheim-food.json, no hash) so the deployed server can reuse or replace them;
        // only the CSS bundle gets the prefix.
        assetFileNames: (asset) => {
          if (asset.originalFileNames.some(isFoodImage)) return 'assets/images/[name][extname]'
          if (asset.originalFileNames.some(isFoodData)) return 'assets/[name][extname]'
          if (asset.names.some((name) => name.endsWith('.css'))) {
            return `assets/${PREFIX}[name]-[hash][extname]`
          }
          return 'assets/[name]-[hash][extname]'
        },
      },
    },
  },
})
