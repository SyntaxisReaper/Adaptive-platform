import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/auth': 'http://localhost:5000',
      '/sessions': 'http://localhost:5000',
      '/users': 'http://localhost:5000',
      '/subjects': 'http://localhost:5000',
    },
  },
})
