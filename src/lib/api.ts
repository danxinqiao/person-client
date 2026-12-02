/**
 * 请求唯一出口（AGENTS.md §6.3）。
 *
 * **整个前端最终发出的 HTTP 请求，只能从这个文件出去。**
 * get / post / put / delete 都只是薄壳，最终汇到同一个 request()。
 *
 * 这样将来要加请求头、埋点、超时、重试、统一错误提示——**只改一处**。
 */

/** HTTP 方法 */
type Method = 'GET' | 'POST' | 'PUT' | 'DELETE'

/** 后端统一错误响应体（plan_server.md §8.1） */
export interface ApiErrorBody {
  /** 机器可读错误码，如 unauthorized / not_found */
  error: string
  /** 给人看的说明 */
  message: string
}

/** 所有非 2xx 响应统一抛这个（组件只 catch 这一种） */
export class ApiError extends Error {
  /** HTTP 状态码 */
  readonly status: number
  /** 后端的机器可读错误码 */
  readonly code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }

  /** 是否为认证失败（后端一律 401，不区分原因，§7.5） */
  get isUnauthorized(): boolean {
    return this.status === 401
  }
}

/** 取 token 的钩子；初始化阶段未接 Supabase，由后续需求注入 */
let tokenProvider: () => Promise<string | null> = async () => null

/** 注入 token 来源（由 lib/supabase.ts 在启动时调用一次） */
export function setTokenProvider(fn: () => Promise<string | null>): void {
  tokenProvider = fn
}

/**
 * 唯一的请求执行函数。
 *
 * @param method HTTP 方法
 * @param path 路径，如 `/api/items`
 * @param body 请求体（GET/DELETE 不传）
 */
async function request<T>(method: Method, path: string, body?: unknown): Promise<T> {
  const token = await tokenProvider()

  const headers: Record<string, string> = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`

  const res = await fetch(path, {
    method,
    headers,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    // 401 由上层统一处理，这里不跟随重定向
    redirect: 'error',
  })

  if (res.status === 204) return undefined as T

  if (!res.ok) {
    let code = 'unknown'
    let message = `请求失败（HTTP ${res.status}）`
    try {
      const parsed = (await res.json()) as Partial<ApiErrorBody>
      if (typeof parsed.error === 'string') code = parsed.error
      if (typeof parsed.message === 'string') message = parsed.message
    } catch {
      // 响应体不是 JSON，保留默认文案
    }
    throw new ApiError(res.status, code, message)
  }

  return (await res.json()) as T
}

/** 对外暴露的唯一入口：四个方法都是薄壳，没有各自逻辑 */
export const api = {
  /** GET —— 无副作用（RFC 9110） */
  get: <T>(path: string): Promise<T> => request<T>('GET', path),
  /** POST —— 非幂等 */
  post: <T>(path: string, body: unknown): Promise<T> => request<T>('POST', path, body),
  /** PUT —— 幂等 */
  put: <T>(path: string, body: unknown): Promise<T> => request<T>('PUT', path, body),
  /** DELETE —— 幂等 */
  delete: <T>(path: string): Promise<T> => request<T>('DELETE', path),
}
