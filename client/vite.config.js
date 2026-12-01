import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Em desenvolvimento, o Vite repassa API, uploads e WebSocket para o servidor Node (porta 3000).
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api/socket.io': { target: 'ws://localhost:3000', ws: true },
      '/api': 'http://localhost:3000',
      '/uploads': 'http://localhost:3000',
    },
  },
})
