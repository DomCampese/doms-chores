import preact from '@preact/preset-vite'
import { defineConfig } from 'vite'
import { version } from './package.json'

export default defineConfig({
  plugins: [preact()],
  define: { 'import.meta.env.VITE_VERSION': JSON.stringify(version) },
  // The local API allows the published site's origin only, so go through a proxy.
  server: { proxy: { '/api': { target: 'http://localhost:8787', ws: true } } },
})
