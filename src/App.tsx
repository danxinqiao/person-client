/**
 * 路由装配。初始化阶段只有一个首页占位。
 */
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { Home } from '@/routes/Home'

export function App() {
  return (
    <BrowserRouter>
      <div className="app-shell">
        <Routes>
          <Route path="/" element={<Home />} />
        </Routes>
      </div>
    </BrowserRouter>
  )
}
