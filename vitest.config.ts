import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'

/**
 * Vitest 独立配置。
 *
 * 与 vite.config.ts 分开，避免 build 相关插件干扰测试。
 */
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    include: ['tests/unit/**/*.{test,spec}.{ts,tsx}'],
    // ★ 不配 bail —— 测试纪律要求跑完再报（team-test-discipline §2）
  },
})
