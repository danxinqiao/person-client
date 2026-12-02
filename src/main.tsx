/**
 * 应用入口：挂载 + Provider 组合。
 */
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient } from '@/lib/queryClient'
import { App } from '@/App'
import '@/styles/global.css'

const rootEl = document.getElementById('root')
if (!rootEl) throw new Error('#root 不存在，index.html 未正确加载')

createRoot(rootEl).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>,
)
