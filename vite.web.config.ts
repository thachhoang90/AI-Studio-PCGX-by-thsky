import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Bản chạy trên trình duyệt: dùng chung giao diện với bản Windows (src/renderer),
// dựng ra thư mục dist-web để đưa lên trang web.
export default defineConfig({
  root: resolve('src/renderer'),
  base: './',
  resolve: {
    alias: {
      '@renderer': resolve('src/renderer/src')
    }
  },
  plugins: [react(), tailwindcss()],
  build: {
    outDir: resolve('dist-web'),
    emptyOutDir: true
  }
})
