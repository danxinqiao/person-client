/**
 * TanStack Query 配置。
 *
 * queryKey 约定：第一项永远是资源复数名（与后端路由对齐），
 * 第二项是参数对象。见 AGENTS.md §6.1。
 */
import { QueryClient } from '@tanstack/react-query'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      /** 服务端数据默认视作 30 秒内新鲜 */
      staleTime: 30_000,
      /** 401 由 lib/api.ts 抛出，这里不重试认证失败 */
      retry: (failureCount, error) => {
        if (error instanceof Error && error.name === 'ApiError') return false
        return failureCount < 2
      },
      refetchOnWindowFocus: false,
    },
  },
})
