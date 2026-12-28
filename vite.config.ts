import preact from '@preact/preset-vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [preact()],
  // The local API allows the published site's origin only, so go through a proxy.
  server: { proxy: { '/api': { target: 'http://localhost:8787', ws: true } } },
})
