import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@/store': path.resolve(__dirname, './src/store/index.ts'),
    },
  },
  server: {
    port: 5173,
    open: false,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          // React 核心：不常变，利用浏览器缓存
          'vendor-react': ['react', 'react-dom', 'react-router-dom'],
          // Leaflet 地图库：体积大，独立分包
          'vendor-leaflet': ['react-leaflet', 'leaflet'],
          // Zustand 状态管理
          'vendor-zustand': ['zustand'],
          // 地图大数据：按需加载后可独立缓存
          'data-map': ['./src/data/mockFacilities.ts', './src/data/mockRoads.ts'],
        },
      },
    },
    // 增大 chunk 大小警告阈值（大数据分包会超过默认 500KB）
    chunkSizeWarningLimit: 800,
  },
})
