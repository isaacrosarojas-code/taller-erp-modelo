import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// base relativa: la app funciona en GitHub Pages dentro de /<repositorio>/
export default defineConfig({
  base: './',
  plugins: [react()],
})
