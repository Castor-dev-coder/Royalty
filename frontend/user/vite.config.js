import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    // Never ship source maps: the bundle is minified and public by design,
    // and maps would only hand out a readable source tree for free.
    sourcemap: false,
  },
})
