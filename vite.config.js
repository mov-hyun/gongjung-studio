import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import serve from './api/service.js'
export default defineConfig({
  build:{
    target:'es2018',
    cssTarget:'safari13',
    rolldownOptions:{output:{
      entryFileNames:'assets/app.js',
      assetFileNames:info=>info.names.some(n=>n.endsWith('.css'))?'assets/app.css':'assets/[name]-[hash][extname]'
    }}
  },
  plugins:[react(), {
    name:'gongjung-dev',
    configureServer(server){ server.middlewares.use('/api/service', serve) }
  }],
  server:{ fs:{ deny:['.env','.env.*','**/.git/**','**/.vercel/**','**/tmp/**','**/*.pem'] } }
})
