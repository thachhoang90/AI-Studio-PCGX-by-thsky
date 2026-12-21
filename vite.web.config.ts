import { resolve } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Bản web gọi API thẳng từ trình duyệt (OpenAI, Anthropic, Google, bên trung gian, địa chỉ chuyển tiếp),
// nên chính sách bảo mật mở connect-src cho mọi địa chỉ https. Mã chạy vẫn chỉ từ chính trang.
function webCsp(): Plugin {
  return {
    name: 'web-csp',
    transformIndexHtml(html) {
      return html.replace("connect-src 'self'", "connect-src 'self' https:")
    }
  }
}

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
  plugins: [react(), tailwindcss(), webCsp()],
  build: {
    outDir: resolve('dist-web'),
    emptyOutDir: true
  }
})
