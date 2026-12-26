import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Relative asset paths allow the same production build to run from file://
// inside the packaged Electron application and from the hosted web app.
export default defineConfig({
  base: './',
  plugins: [react()],
})
