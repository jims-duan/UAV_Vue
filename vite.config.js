import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    vue(),
    vueDevTools(),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    },
  },
  // 添加服务器配置
  server: {
    port: 80,           // 修改为你想要的端口号
    host: '0.0.0.0',      // 允许局域网访问
    strictPort: true,     // 端口被占用时直接退出而不是尝试下一个端口
    open: false            // 启动时自动打开浏览器
  }
})
