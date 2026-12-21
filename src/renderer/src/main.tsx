import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/be-vietnam-pro/400.css'
import '@fontsource/be-vietnam-pro/500.css'
import '@fontsource/be-vietnam-pro/600.css'
import '@fontsource/be-vietnam-pro/700.css'
import './styles/index.css'
import App from './App'

const root = document.getElementById('root')
if (!root) throw new Error('Thiếu phần tử #root trong index.html')

const start = (): void => {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>
  )
}

// App Windows có sẵn window.api từ preload. Trên trình duyệt thì dựng bộ lệnh tương tự ngay trong trang.
if (window.api) start()
else {
  void import('./web/webApi').then(({ createWebApi }) => {
    window.api = createWebApi()
    start()
  })
}
