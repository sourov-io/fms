import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

// "npm run build:preview" makes one file with sample data and no server.
export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), mode === 'preview' && viteSingleFile()],
  build: { outDir: mode === 'preview' ? 'dist-preview' : 'dist' },
  server: { proxy: { '/api': 'http://127.0.0.1:8010' } },
}))
