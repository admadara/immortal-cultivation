import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const capacitorBuild = env.CAPACITOR_BUILD === '1'
  const electronBuild =
    env.ELECTRON_BUILD === '1' || (mode === 'production' && !capacitorBuild)
  const apiProxyTarget = env.VITE_API_PROXY || env.VITE_API_BASE || 'http://127.0.0.1:3000'

  return {
    plugins: [vue()],
    base: electronBuild || capacitorBuild ? './' : '/',
    optimizeDeps: {
      include: ['vue', 'vue-router', 'pinia'],
    },
    build: {
      outDir: 'dist',
      emptyOutDir: true,
    },
    server: {
      host: true,
      port: 5173,
      strictPort: true,
      proxy: {
        '/api': {
          target: apiProxyTarget,
          changeOrigin: true,
        },
      },
    },
    preview: {
      host: true,
      port: 5173,
      proxy: {
        '/api': {
          target: apiProxyTarget,
          changeOrigin: true,
        },
      },
    },
  }
})
