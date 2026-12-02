# AGENTS-TEMPLATE — person-client

> **这是 `person-client` 仓 `AGENTS.md` 的模板。** 建仓时拷贝为仓库根的 `AGENTS.md`。
> **为什么模板不叫 `AGENTS.md`**：DSH 会从 cwd 逐层向上自动加载 `AGENTS.md`；模板放在 `person_web/templates/` 下若叫 `AGENTS.md`，会污染所有会话的上下文。
>
> 规则冲突优先级：**本文件 > `fe-*` skill > `plan_client.md` > `plan_team.md`**（编码层越具体越优先；流程层仍以 `plan_team.md` 为准）。

---

## 0. ★ 必读一屏（只有这 17 条会被逐条审核，其余章节按需查阅）

1. **分层**：`routes/` 只做页面组装；业务数据访问在 `features/<域>/`；跨域复用才提到 `components/`。
2. **服务端数据不进 Zustand**：一律走 TanStack Query；store 只放客户端状态。
3. **可见性最小**：组件内部辅助函数**不 export**；只在 feature 内用的类型不 export；**禁止模块级可变全局**。
4. **请求只经 `lib/api.ts`**：组件内禁止 `fetch`；禁止组件内取 token。
5. **分页必须封顶**：请求 `limit` 有上限常量，且**与后端 `MAX_PAGE_SIZE` 对齐**；不得传用户可控的任意值。
6. **禁止竞态**：`useEffect` 里必须处理「旧响应晚到」，用 `AbortController` 或标志位丢弃；依赖数组必须完整。
7. **复用三条件**：第三次出现、**变化方向一致**、**不跨层**。不满足就不抽。
8. **社区惯例优先**：Prettier 默认、React Hooks 规则、语义化标签 + `aria-*`。**偏离必须记录原因。**
9. **`any` / `as` / `!` 三禁**：用 `unknown` + 类型收窄、类型守卫、显式判空。
10. **移动端 8 条**：375×812、`100dvh`、safe-area、无 hover-only、≥44px、长列表、输入框 ≥16px、图表重排。
11. **不单独升级依赖**：先核对 peer 链（TypeScript 7 / React 19 / Vite 8 / RR v8 都会连环崩）。
12. **标识符必须是英文**，禁止拼音（`yonghu` ✗ → `user` ✓）。
13. **接口/类型每个字段必须有中文注释**；**状态码/联合类型要写出每个值含义**。
14. **禁止魔法数字**：`if (status === 1)` ✗，用常量或联合类型。
15. **请求唯一出口**：`get/post/put/delete` 最终都汇到 `lib/api.ts` 的 `request()`；组件禁止 `fetch`。
16. **时间按 UTC 处理**，展示时才用 `Intl.*` 转本地。
17. **不确定就停**：该不该抽组件、该不该加依赖、要不要偏离惯例 → **退回编排者**。

> 下面各章是这 12 条的展开与例外。**读不完没关系，上面 12 条必须做到。**
>
> **章节地图**：§2–§8 是编码主干（必看）；**§5.1–§5.4 是 P0**；**§14 是 P1（AI 通病）**；**§15 是 P2（惯例细节）**。§6–§13 是流程与记录。

---

## 1. 这是什么仓

person-client 是**个人网站的前端**，移动优先、单代码适配桌面。

| 项 | 内容 |
|---|---|
| 构建 | Vite **6.4.6** |
| 框架 | React **18.3.1** |
| 语言 | TypeScript **5.9.3** |
| UI | AntD-Mobile **5.43.0**（内容居中限宽） |
| 路由 / 状态 / 请求 | React Router **7.18.7** / Zustand **5.1.0** / TanStack Query **5.108.4** |
| 图表 | Recharts **3.11.3** |
| 测试 | Vitest 5.1.2 + Testing Library 16.3.3 + Playwright 1.65.1（双视口） |
| 认证 | Supabase（前端登录与刷新，后端只验签） |

### ★ 版本锁定（不可「顺手升级」）

| 包 | 升级会怎样 |
|---|---|
| TypeScript 5.9.3 → 7.x | 7.x 是编译器重写，`typescript-eslint` 等生态未跟上 |
| React 18.3.1 → 19.x | React Router v8 要求 ≥19.2.7，会连带被迫升级 |
| Vite 6.4.6 → 8.x | `@vitejs/plugin-react` 6.x 要求 vite 8，引入 oxc/rolldown 依赖链 |
| react-router-dom 7.18.7 → 8.x | **peer 要求 React ≥19.2.7，与 React 18 直接冲突** |

**升一个牵动一串。** 任何升级必须先核对 peer 链、写进开发文档、经审核 A。

---

## 2. 目录与分层

```
src/
├── main.tsx           # 挂载 + Provider 组合
├── App.tsx            # 路由装配
├── routes/            # 按页面组织
├── components/        # 可复用组件（跨域）
├── features/          # ★ 按业务域组织（数据 + 组件 + hooks）
├── lib/
│   ├── supabase.ts    # ★ 单例
│   ├── api.ts         # ★ fetch 封装（注入 token + 401 处理）
│   └── queryClient.ts
├── stores/            # Zustand
├── styles/
│   ├── global.css     # app-shell、断点、safe-area
│   └── tokens.css     # 设计变量
└── types/
    └── api.gen.ts     # ★ 从 OpenAPI 生成，不手写
```

### 分层原则

| 层 | 放什么 | 不放什么 |
|---|---|---|
| `routes/` | 页面级组装 + 路由参数解析 | 业务逻辑、直接 fetch |
| `features/<域>/` | 该业务域的数据访问、hooks、组件 | 跨域复用的东西 |
| `components/` | **跨域**可复用组件 | 业务特定组件（放 features） |
| `lib/` | 基础设施（api、supabase、queryClient） | 业务逻辑 |
| `stores/` | **纯客户端**状态 | 服务端数据（用 TanStack Query） |

**判定**：只在一个 feature 用的组件，放 `features/<域>/components/`；两个以上 feature 用，才提 `components/`。

---

## 3. 命名规范

### 3.1 通用禁令（ESLint 管不到的语义层）

| 禁止 | 应改为 |
|---|---|
| ❌ `IItem` / `TItem` 前缀 | `Item` / `ItemType` |
| ❌ 缩写（除公认：`id` `url` `http` `api` `props` `ref`） | 全拼 |
| ❌ 单字母变量（循环 `i`、泛型 `T`/`K` 除外） | 有意义的词 |
| ❌ `data` / `info` / `temp` / `obj` 这类无信息量名 | 说清是什么数据 |
| ❌ 布尔用名词 | `isLoading`（不是 `loading`） |
| ❌ 函数名用名词 | `handleSubmit` / `formatDate`（不是 `submit`） |
| ❌ **拼音命名** `yonghu` / `huoquLieBiao` / `zhuangtai` | 英文 `user` / `fetchList` / `status` |

### 3.1.1 ★ 标识符必须是英文（禁止拼音）

**AI 最容易在这里犯错且不自知**——会把中文需求直接音译成拼音。

```ts
// ❌ 拼音
function huoquYonghuLieBiao() {}
interface YongHu { mingzi: string; nianling: number }
const shifouQiyong = true

// ✅ 英文
function fetchUserList() {}
interface User { name: string; age: number }
const isEnabled = true
```

| 场景 | 做法 |
|---|---|
| 中文需求里的概念 | **先翻译成英文**再命名 |
| 已收录的领域词 | 用业界通行英文（`auth` / `invoice` / `dashboard`） |
| 实在没有对应英文 | 用描述性英文短语（`pendingReviewCount`），**不用拼音** |
| 注释与文案 | **中文**；但**标识符一律英文** |

**审核怎么查**：`grep -rniE "(yonghu|huoqu|shuju|liebiao|zhuangtai|shijian|mingzi|chaxun|baocun)" src/` 应为 0。

### 3.2 各类型命名表

| 对象 | 规则 | 例 |
|---|---|---|
| **组件** | PascalCase，与文件同名 | `ItemList.tsx` → `export function ItemList()` |
| **Hook** | `use` + PascalCase | `useItemList` / `useAuthSession` |
| **事件处理器** | `handle` + 事件名 | `handleSubmit` / `handleItemClick` |
| **回调 prop** | `on` + 事件名 | `onSubmit` / `onItemSelect` |
| **普通函数** | camelCase，**动词开头** | `formatDate` / `parseQuery` |
| **变量** | camelCase，名词 | `itemCount` / `currentUser` |
| **真常量**（模块级、不随运行时变） | `UPPER_SNAKE_CASE` | `MAX_PAGE_SIZE` / `API_BASE_URL` |
| **类型 / 接口** | PascalCase，**无前缀** | `Item` / `CreateItemRequest` |
| **枚举成员** | PascalCase | `Status.Active` |
| **Zustand store** | `use<域>Store` | `useItemStore` |

**组件文件的 default / named export**：统一用 **named export**（`export function ItemList`），不用 `export default`——便于重命名追踪与 tree-shaking。

### 3.3 文件命名

| 类型 | 规则 | 例 |
|---|---|---|
| React 组件 | **PascalCase.tsx** | `ItemList.tsx` |
| Hook | camelCase，`use` 开头 | `useItemList.ts` |
| 工具 / 非组件模块 | camelCase | `formatDate.ts` |
| 类型 | camelCase | `api.gen.ts` |
| Store | `<域>Store.ts` | `itemStore.ts` |
| 样式 | camelCase | `global.css` |

**禁止 `index.tsx` 作为组件入口**——用具名文件，避免「一堆 index」无法区分。

---

## 4. 跨端命名边界

| 层 | 风格 | 例 |
|---|---|---|
| 后端 JSON（契约约定） | `camelCase` | `createdAt` |
| `contract/openapi.yaml` | `camelCase` | `createdAt` |
| `src/types/api.gen.ts`（**生成物**） | `camelCase` | `createdAt` |
| 本仓手写代码 | `camelCase` | `createdAt` |

后端在 Response/Request DTO 上加了 `#[serde(rename_all = "camelCase")]`（见 person-server 的 AGENTS.md），所以**前端拿到的就是 camelCase，不需要任何转换**。

**若发现字段是 snake_case → 说明后端漏了 `rename_all`，退回后端修，前端不要做转换。**

---

## 5. 硬禁止项

| 禁止 | 替代 |
|---|---|
| ❌ `any` | `unknown` + 类型收窄 |
| ❌ `as` 强转（`api.gen.ts` 内部除外） | 类型守卫 / 生成的类型 |
| ❌ 非空断言 `!` | 显式判空 |
| ❌ 组件内 `fetch` / `axios` | TanStack Query + `lib/api.ts` |
| ❌ 组件内取 token | 走 `lib/api.ts` |
| ❌ 手写后端响应类型 | `pnpm gen:api` 生成 |
| ❌ 内联 style 对象（动态值除外） | `styles/` 或 CSS 变量 |
| ❌ `useEffect` 里做数据请求 | TanStack Query 的 `queryFn` |
| ❌ `100vh` | `100dvh` |
| ❌ hover-only 交互 | 触屏可用的显式操作 |
| ❌ `index.tsx` 作为组件入口 | 具名文件 |
| ❌ `export default` | named export |

---

### 5.1 ★ 可见性最小化

**默认不 export。** 只在被外部使用时才导出，**能用小的就不用大的**：

| 场景 | 做法 |
|---|---|
| 组件内部辅助函数 | **不 export**，写在组件文件内 |
| 只在 `features/<域>/` 内用的组件 / 类型 | **不 export** 到域外 |
| 真正跨域复用 | 才提到 `components/` 并 export |
| 模块级变量 | **可变全局一律禁止**；只读配置用 `as const` |

```ts
// ❌ 什么都 export，任何人可改
export let currentUser = null
export function format(i) { ... }      // 只有本文件用

// ✅ 最小暴露
function formatItem(i: Item): string { ... }   // 文件内私有
const MAX_PAGE_SIZE = 100 as const             // 只读
export function ItemList() { ... }             // 真正被外部使用
```

**禁止**：`window.xxx = ...` 挂全局、`globalThis` 上的可变状态、单例里存可变数据（除 supabase / queryClient 这类框架单例）。

> **审核怎么查**：`grep -rn "^export" src/features/<域>/` 后问「域外谁在用」。

---

### 5.2 ★ 复用与抽象：默认不抽

**「有重复就抽离」是错的判据。** 三条件**同时满足**才抽：

| # | 条件 | 反例（不该抽） |
|---|---|---|
| 1 | **第三次出现**（Rule of Three） | 两处相似 → 先留着 |
| 2 | **变化方向一致** | 两处都用 `formatDate`，但一个要 UTC 一个要本地时区 → **各写各的** |
| 3 | **不跨层** | `routes/` 与 `features/` 的相似逻辑 → 不抽（会破坏页面组装职责） |

**组件抽取的额外门槛**（不是所有 JSX 都该成组件）：

| 该抽 | 不该抽 |
|---|---|
| 有**独立状态** | 只是几行 JSX |
| 被**两处以上**使用 | 只用一次且只有 5 行 |
| 渲染逻辑复杂（超过约 80 行） | 拆出来反而要传 10 个 props |

**抽完过一关**：如果需要 **5 个以上 props** 且大多是布尔开关，说明抽错了 → 拆回去。

```tsx
// ❌ 参数爆炸
<Card showHeader showFooter hasBorder isCompact withShadow onA onB onC />

// ✅ 分成明确的两三个组件
<CompactCard />
<DetailedCard />
```

**不该抽的典型场景**：跨层复用（routes ↔ features）、只是 JSX 长得像、为了「组件化」而拆成一堆薄壳。

---

### 5.3 ★ 社区惯例及其裁决

| 场景 | 遵循 |
|---|---|
| 代码格式 | **Prettier 默认配置，不自定义** |
| Lint | **ESLint 9 recommended + `eslint-plugin-react-hooks`** |
| Hooks | **官方规则**：只在顶层调用、依赖数组完整（`react-hooks/exhaustive-deps` 不关闭） |
| HTTP 语义 | RFC 9110；前端不因「方便」用 `GET` 做写操作 |
| 可访问性 | **语义化标签优先**（`<button>` 不用 `<div onClick>`）；图标按钮必须有 `aria-label`；键盘可达 |
| 数据格式 | 时间用 ISO 8601 字符串；金额**不用浮点** |
| 命名 | 本仓约定见 §3（组件 PascalCase、Hook `use*`） |

**冲突裁决（必须遵守）**：

> 社区惯例 vs 本仓约定冲突时 → **本仓约定优先**，但**必须在「§13 偏离记录」写清：偏离了哪条、为什么、谁批准。**
> 不写记录的偏离，审核按「违反规范」处理。

---

### 5.4 ★ P0 正确性（这七条不满足不得交付）

#### ① 输入校验与展示安全

| 要求 | 说明 |
|---|---|
| 表单校验**前后端都要做** | 前端校验是**体验**，不是安全；不能因为前端校验了就不做后端 |
| 展示用户输入 | **不要 `dangerouslySetInnerHTML`**；必须用时走 `DOMPurify` 并注释说明 |
| URL 参数 | 解析后校验类型，**不信任 `location.search`** |
| `key` | 列表用稳定业务 id，**不用数组下标**（排序后会错位） |

#### ② 分页必须封顶

```ts
export const MAX_PAGE_SIZE = 100   // ★ 与后端 MAX_PAGE_SIZE 对齐

const limit = Math.min(requested, MAX_PAGE_SIZE)
```

**理由**：不做前端封顶，用户（或 bug）能一次性拉全表，浏览器直接卡死。

#### ③ 禁止竞态（前端最高发的真 bug）

```ts
// ❌ 快速切页 → 旧响应晚到 → 覆盖新数据
useEffect(() => {
  fetchData(page).then(setData)
}, [page])

// ✅ 用 TanStack Query（自带取消与竞态处理）
useQuery({ queryKey: ['items', { page }], queryFn: () => api.list(page) })

// ✅ 非要手写时，丢弃过期响应
useEffect(() => {
  const ac = new AbortController()
  fetchData(page, ac.signal).then(setData).catch(() => {})
  return () => ac.abort()
}, [page])
```

**规则**：
- 数据请求**优先用 TanStack Query**（它已处理）
- 手写 `useEffect` 必须有清理函数
- **依赖数组必须完整**，不得靠 `// eslint-disable-next-line`

#### ④ 显式处理三态

每个数据展示**必须同时处理**：`loading` / `error` / `empty`。

```tsx
if (isLoading) return <Skeleton />
if (error) return <ErrorState onRetry={refetch} />
if (!data?.length) return <EmptyState />
return <List items={data} />
```

**只写 happy path 是最常见的交付缺陷**，审核 B/C 都会退。

#### ⑤ 错误边界

路由级至少一处 `ErrorBoundary`，防止单组件抛错导致整页白屏。

#### ⑥ 依赖引入门槛

| 引进前必须回答 | — |
|---|---|
| 现有依赖能不能做到？ | 能就别加 |
| 体积多大？（用 `bundlephobia` 判断） | 大的要说明 |
| 维护活跃吗？许可证兼容吗？ | — |
| **是否与锁定版本冲突？** | 尤其 React 18 / Vite 6 的 peer 链 |

**新依赖必须在开发文档声明理由，经审核 A 通过。**

#### ⑦ `useMemo` / `useCallback`：默认不写

```ts
// ❌ AI 的默认：见函数就包
const handleClick = useCallback(() => setX(1), [])

// ✅ 只在两种情况用
// 1) 计算确实昂贵（大数组排序/过滤）
// 2) 依赖稳定性会影响下游（传给 memo 组件 / 作为 useEffect 依赖）
```

**理由**：React 18 下大部分 `useMemo` 反而更慢（比较依赖 + 缓存开销）。**「预防性优化」是本末倒置。**

---

## 6. 框架约定

### 6.1 TanStack Query

```ts
// ★ queryKey 第一项永远是资源复数名（与后端路由对齐）
useQuery({
  queryKey: ['items', { page, size }],
  queryFn: () => api.get<ItemListResponse>('/api/items', { page, size }),
})

// 变更后失效同域
useMutation({
  mutationFn: (body: CreateItemRequest) => api.post('/api/items', body),
  onSuccess: () => queryClient.invalidateQueries({ queryKey: ['items'] }),
})
```

| 规则 | 说明 |
|---|---|
| `queryKey[0]` | **资源复数名**，与后端资源对齐 |
| `queryKey[1]` | 参数对象（无参数则省略） |
| 数据获取 | 只在 `queryFn` 里，不在 `useEffect` |
| 失效 | `invalidateQueries({ queryKey: ['<资源>'] })` 会级联所有带该前缀的查询 |

### 6.2 Zustand（只放客户端状态）

```ts
// stores/itemStore.ts
export const useItemStore = create<ItemState>()((set) => ({
  selectedId: null,
  selectItem: (id) => set({ selectedId: id }),
}))
```

**禁止把服务端数据放进 store**——那是 TanStack Query 的职责。store 只放：选中项、UI 开关、草稿、本地偏好。

### 6.3 ★ 请求唯一出口 `lib/api.ts`

**规定：整个前端最终发出的 HTTP 请求，只能从这一个文件出去。**

`get` / `post` / `put` / `delete` 各自是薄壳，**最终都汇到同一个 `request()`**：

```ts
// lib/api.ts —— 唯一出口
async function request<T>(method: Method, path: string, body?: unknown): Promise<T> {
  // 1. 取 token（supabase.auth.getSession）
  // 2. 带 Authorization: Bearer
  // 3. 统一解析 {error, message}，非 2xx 抛 ApiError
  // 4. 401 → 尝试一次 refreshSession() → 成功则重试原请求
  // 5. refresh 也失败 → 跳登录页，但保留页面状态
}

export const api = {
  get:    <T>(path: string)              => request<T>('GET', path),
  post:   <T>(path: string, body: Body)  => request<T>('POST', path, body),
  put:    <T>(path: string, body: Body)  => request<T>('PUT', path, body),
  delete: <T>(path: string)              => request<T>('DELETE', path),
}
```

| 规则 | 为什么 |
|---|---|
| **所有请求只能经过 `request()`** | 将来加请求头、埋点、超时、重试、统一错误提示 —— **只改一处** |
| 组件**禁止** `fetch` / `axios` / 自己拼 URL | 绕过出口 = 将来改不动 |
| `get/post/put/delete` **不允许有独立实现** | 它们必须只是 `request()` 的薄壳，各有逻辑就会分裂 |
| 类型出口也在这里 | `api.get<ItemListResponse>` 的泛型声明集中在调用处，不在组件里各写各的 |
| 错误类型统一 | 非 2xx 一律抛 `ApiError { code, message }`，组件只 catch 这一种 |

```ts
// ❌ 绕过出口
const res = await fetch(`/api/items?page=${page}`)

// ✅
const data = await api.get<ItemListResponse>(`/api/items?page=${page}`)
```

> **审核怎么查**：`grep -rn "fetch(\|axios\|XMLHttpRequest" src/ | grep -v "lib/api.ts"` 应为 0。

### 6.4 认证（Supabase）

```ts
// lib/supabase.ts —— 单例
persistSession: true,
autoRefreshToken: true,     // ★ token 只有 1 天
detectSessionInUrl: true,
```

| 规则 | 说明 |
|---|---|
| `token` 只存 localStorage | 不得进 URL、不得进其他持久化位置 |
| 401 处理 | 先试一次 refresh → 失败跳登录**但保留已填内容** |
| 不解析 401 原因 | 后端一律 401，不给用户「账号不存在」之类提示 |
| 长表单 | **必须做本地草稿**（localStorage/IndexedDB），重登可回填 |

---

## 7. 移动端硬规则（8 条，写代码时就守）

| # | 规则 | 为什么 |
|---|---|---|
| 1 | 每个页面必须验证 **375×812** | 基线 |
| 2 | 高度用 **`100dvh`**，不用 `100vh` | iOS 地址栏伸缩会让 `100vh` 溢出 |
| 3 | 刘海屏/手势区用 `env(safe-area-inset-*)` | 内容会被挖孔或指示条遮挡 |
| 4 | **不得有 hover-only 交互** | 触屏无 hover，等于功能不存在 |
| 5 | 可点区域 **≥ 44×44 px** | 手指精度 |
| 6 | 长列表用虚拟滚动或分页 | 手机渲染 1000 条会卡死 |
| 7 | 输入框 `font-size` **≥ 16px** | 小于 16px 时 iOS 自动放大页面 |
| 8 | Recharts 在 375px 下**必须重排**，不横向滚动 | 默认宽度会溢出 |

### 布局：单代码 + 内容居中限宽

```css
.app-shell { max-width: 1440px; margin-inline: auto; }
html { font-size: 16px; }
@media (min-width: 768px) { html { font-size: 17px; } }
```

**允许脱离 AntD-Mobile 自写**（其余一律用组件库）：桌面端数据表格、需并排多列的表单/看板、图表容器。

---

---

## 8. 注释规范

| 规则 | 说明 |
|---|---|
| **语言** | **中文** |
| **写什么** | 写**为什么**，不写**做什么** |
| **必须注释** | 非显然的 401 重试逻辑、SDK 限制、移动端 hack（每处 hack 说明针对哪个浏览器的什么问题） |
| **组件 props** | 复杂 props 用 JSDoc 说明语义 |
| **禁止** | 注释掉的死代码（直接删，git 里有历史） |

```tsx
// iOS Safari 的 100vh 会把地址栏算进视口，收起时溢出 ~60px。
// 用 dvh 跟随动态视口高度。见 plan_client.md §4 第 2 条。
```

---

### 8.1 ★ 接口 / 结构字段必须有中文注释

**规则**：类型定义（`interface` / `type`）里**每个字段**都要有中文注释；**联合类型 / 状态码要写出每个值的含义**。

```ts
/** 物品 */
export interface Item {
  /** 主键 */
  id: number
  /** 标题，1–200 字符 */
  title: string
  /** 状态：0=草稿 1=已发布 2=已归档 */
  status: 0 | 1 | 2
  /** 创建时间，ISO 8601（UTC） */
  createdAt: string
  /** 删除时间；未删除时为 null */
  deletedAt: string | null
}
```

| 对象 | 要求 |
|---|---|
| 接口 / 类型字段 | `/** */` 中文注释说明含义 + 单位/格式 |
| **状态码 / 联合类型** | **写出每个值的含义** ← 最容易被漏 |
| 可空字段 | 说明「什么情况下为 null」 |
| 常量 | 说明用途 |

### 8.2 ★ 禁止魔法数字

```ts
// ❌ 读代码的人不知道 1 是什么
if (item.status === 1) { ... }

// ✅ 用联合类型 + 常量
const ITEM_STATUS = { DRAFT: 0, PUBLISHED: 1, ARCHIVED: 2 } as const
if (item.status === ITEM_STATUS.PUBLISHED) { ... }
```

错误码同理：前端按 `error` code 分支时，**code 字符串必须集中定义**，不在组件里硬写。

### 8.3 ★ 时间一律按 UTC 处理，展示时才转本地

```ts
// ✅ 后端给 ISO 8601（UTC）；展示时转本地
new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short' })
  .format(new Date(item.createdAt))
```

**禁止**：在后端就返回本地时间；在前端手拼 `getMonth() + 1`。

---

## 9. 提交与 PR

### 9.1 提交信息格式（★ 首行必须带需求编号）

```
<需求编号>: <动词> <对象>

[可选正文]
```

例：

```
20261202-auth: 实现登录页与 Supabase 会话
20261202-auth: 修复 401 重试后未保留表单内容
20261202-auth: 新增 ItemList 组件
```

### 9.2 PR 描述必填

与后端同：变更目的（编号+一句话）、实质变更内容、审核结论（§6.4 格式）、**当前** CI 绿链接、影响面（是否改移动端布局 / 是否改接口消费）。

---

## 10. 质量闸门

### 10.1 本地闸门（交付测试前必须自己过）

```bash
pnpm typecheck     # tsc --noEmit
pnpm lint          # ESLint + Prettier
pnpm build         # Vite 生产构建
```

**证据**：三条命令的**完整输出**写进开发文档阶段二。

**不要求**本地跑 Vitest / Playwright（那是测试环节）；**不要求**跑全量 E2E。

### 10.2 DoD（Definition of Done）

一个前端任务完成 = **全部满足**：

1. 无版本漂移；依赖变更已声明且核对 peer 链
2. 后端响应类型来自 `api.gen.ts`（非手写）；`contract/openapi.yaml` 与冻结稿逐字一致
3. 移动端 8 条全部满足；375×812 已验证
4. 本地闸门三条全过（证据在开发文档阶段二）
5. 无 `any` / 无 `as` 强转 / 无 `!` 非空断言
6. 所有请求经 `lib/api.ts`；组件内无取 token 逻辑
7. 文件结构有变更 → aoci 索引已刷新且同提交
8. `dev` 的 CI 绿

---

## 11. 禁止事项汇总

1. ❌ 直接推 `main`（只能 `dev` → PR）
2. ❌ 修改 `.github/**`（归人；需要改只提变更请求）
3. ❌ 提交任何密钥（Supabase `anon key` 之外也不得提交其他敏感值）
4. ❌ 单独升级依赖
5. ❌ 手写后端响应类型
6. ❌ 在 `person_web` 或其他路径下写前端代码
7. ❌ 把服务端数据放进 Zustand
8. ❌ 写其他角色的产物（`tests/**` 归测试）
9. ❌ `token` 进 URL 或非 localStorage 位置

---

## 12. 遇到不确定时

| 情况 | 动作 |
|---|---|
| 需求/验收标准不清 | **退回编排者**，不自行猜测补全 |
| 契约未冻结或缺失 | 退回，等 N5 |
| 后端返回的字段与预期不符 | 退回：可能是后端漏了 `rename_all`，**不要在本地转换** |
| 需要脱离 AntD-Mobile 自写 | 先确认是否属于允许的三种场景，否则用组件库 |
| 规范之间冲突 | 按本文件开头优先级；仍冲突 → 退回编排者 |

### 12.1 ★ 编码层的岔路口（这些**必须问**，不要自己拍板）

AI 遇到这类选择时会按「看起来更专业」拍板，但正确判据是「更适合这个项目」。**以下六种必须退回**：

| 岔路 | 为什么不能自己定 |
|---|---|
| **这段 JSX 该抽成组件吗？** | 抽错比重复贵（§5.2） |
| **该加一个新依赖吗？** | 体积 / 维护 / 许可证 / **peer 链冲突** |
| **这条社区惯例要不要偏离？** | 偏离必须记录（§5.3） |
| **这个值该放 Zustand 还是 Query？** | 服务端数据一律 Query；判断错会导致缓存不同步 |
| **要不要做代码分割 / 懒加载？** | 影响首屏与路由结构，属方案层决策 |
| **要不要改 `playwright.config.ts` / `vite.config.ts`？** | 影响 CI 与测试，需审核 A 确认 |

**注意**：这不是「什么都要问」。能通过读本文档、读 `plan_client.md`、读验收标准得到答案的，**必须自己解决**——只在「文档没写、且影响面超出本次改动」时才问。

---

## 13. 偏离记录（★ 本仓对社区惯例的显式例外）

> 每一条都要写清「偏离了什么、为什么、谁批准」。**不写记录的偏离按违规处理。**

| # | 偏离的惯例 | 本仓做法 | 原因 | 批准 |
|---|---|---|---|---|
| 1 | 不建 `feat/*` 功能分支 | 直接在 `dev` 开发 | 只有本方案 agent 会改代码，分支纯属开销（`plan_team.md` §4.2） | 已定稿 |
| 2 | 不追求 REST 纯度 | 允许聚合端点 | 移动端多次往返体验差 | 待确认 |
| 3 | 不做 SSR | 纯 CSR + Vite | 单代码适配、部署简单 | 已定稿 |
| 4 | 桌面端不自适应放大 | 内容居中限宽 1440px | AntD-Mobile 无桌面版，成本最低路线（`plan_client.md` §2.3） | 已定稿 |

**新增偏离时**：在开发文档「风险 / 待确认点」提出 → 审核 A 判定 → 批准后补进本表。

---

## 14. ★ P1：AI 通病（会显著降质，但不是硬阻断）

> 本节不列入必读一屏，遇到对应场景时查阅。审核按「非阻断问题」记录。

### 14.1 依赖引入门槛（★ 前端最危险，因为 peer 链会连锁崩）

前端比后端更危险：**版本锁得死**，加一个包可能被迫升 React / Vite，反过来带崩整条链。

**引入前依次回答六个问题**：

| # | 问题 | 不过则 |
|---|---|---|
| 1 | 现有依赖能不能做到？（AntD-Mobile / TanStack Query / Zustand 已有能力） | 能就别加 |
| 2 | **peer 链会不会逼我们升级 React 18 / Vite 6 / RR v7？** | **会 → 一律不加**（这是硬红线） |
| 3 | 体积多大？（`bundlephobia` 看 gzip 后大小） | > 30KB 要说明理由 |
| 4 | 还在维护吗？支持 React 18 吗？ | 只支持 19 的不加 |
| 5 | 许可证兼容吗？ | GPL 需人确认 |
| 6 | 只为一个小功能？ | 不如自己写 |

```jsonc
// ❌ 典型的连环崩
"some-date-lib": "2.0.0"   // peer: react@^19 → 被迫升 React → RR v7 崩

// ✅ 不加，用 Intl.DateTimeFormat
```

**流程**：新依赖写进开发文档「依赖变更声明」（含上面 6 问结论），**经审核 A 通过**。

### 14.2 `useMemo` / `useCallback` / `React.memo`：默认不写

§5.4 ⑦ 已说「默认不写」，这里给**判断表**：

| 该用 | 不该用 |
|---|---|
| 计算确实昂贵：大数组 `sort` / `filter` / 复杂聚合（几百项以上） | 一个 `map`、一个字符串拼接 |
| 结果作为 `useEffect` 依赖，不稳定会导致重复请求 | 传给普通 DOM 元素 |
| 传给 `React.memo` 组件且该组件渲染昂贵 | 传给非 memo 组件（包了也没用） |
| 创建昂贵的对象（如 Recharts 的 `data` / `options`） | 每次渲染都变的简单对象 |

```tsx
// ❌ 无效优化：接收方不是 memo 组件
const handleClick = useCallback(() => setOpen(true), [])
<Button onClick={handleClick} />

// ✅ 直接写
<Button onClick={() => setOpen(true)} />
```

**`React.memo` 同理**：只在「props 稳定 + 渲染昂贵 + 父组件频繁重渲染」三者同时成立时才用。

### 14.3 组件抽取粒度

§5.2 讲了「复用三条件」，这里补**只出现一次时该不该拆**：

| 该拆 | 不该拆 |
|---|---|
| 渲染逻辑 > 约 **80 行** | < 20 行且只用一次 |
| 有**独立状态**且与父组件无关 | 只是把 JSX 挪个位置 |
| 需要**独立测试** | 拆完要传 8 个 props |
| 同一页面多处相似但**数据源不同** | 为了「文件不超过 N 行」而机械拆分 |

**判断口诀**：**拆分的理由是「独立变化」或「独立测试」，不是「文件太长」。**

### 14.4 死代码

| 禁止 | 说明 |
|---|---|
| ❌ 注释掉的 JSX / 函数 | 直接删，git 里有历史 |
| ❌ 未使用的 import | ESLint 会报，但别靠它兜底 |
| ❌ `_unused` 前缀续命 | 直接删 |
| ❌ 未使用的 `export` | 见 §5.1，不用的不要导 |

---

## 15. ★ P2：社区惯例的细节（按需查阅）

### 15.1 可访问性 a11y（★ 这是「社区惯例」最硬的部分）

与 §7 移动端第 4 条「无 hover-only」是同一件事的两面：**触屏和键盘用户都得能用**。

| 规则 | 做法 | 反例 |
|---|---|---|
| **语义化标签优先** | `<button>` / `<a>` / `<nav>` / `<main>` | `<div onClick>` 冒充按钮（键盘不可达） |
| **图标按钮必须有 `aria-label`** | `<button aria-label="关闭">✕</button>` | 只有图标没有文字 |
| **表单控件必须有 label** | `<label htmlFor="x">` 或 `aria-label` | 只有 placeholder（消失后无提示） |
| **键盘可达** | Tab 能到、Enter/Space 能触发 | 自定义 div 按钮不响应键盘 |
| **焦点可见** | 不写 `outline: none`（或给了替代样式） | `*:focus { outline: none }` |
| **焦点管理** | 弹窗打开时焦点移入，关闭时归还 | 弹窗打开后焦点还在背后页面 |
| **错误提示可被读出** | 用 `aria-live` 或 `role="alert"` | 只在视觉上标红 |
| **图片有 alt** | 装饰图用 `alt=""` | 缺失 `alt` |
| **对比度** | 正文 ≥ 4.5:1 | 浅灰字配白底 |

```tsx
// ❌ 键盘不可达
<div className="btn" onClick={submit}>提交</div>

// ✅
<button type="button" onClick={submit}>提交</button>
```

> **审核怎么查**：跑 Playwright 时用键盘 Tab 走一遍主流程；或用 `axe-core`（若引入，属测试依赖）。

### 15.2 import 规范与循环依赖

| 规则 | 说明 |
|---|---|
| **路径** | 跨目录用 `@/` 别名（若配置），同目录用 `./`；**禁止 `../../../../`** 超过三层 |
| **顺序** | 外部包 → 内部绝对路径 → 相对路径 → 样式；组间空行。交给 ESLint `import/order` 管 |
| **禁止循环依赖** | `a.ts` 引 `b.ts`、`b.ts` 又引 `a.ts` → 构建可能报 `undefined` |
| **类型导入** | `import type { X }`（避免运行时引入） |
| **不要 `import * as`** | 破坏 tree-shaking |

**循环依赖的典型来源**：`features/a` ↔ `features/b` 互相引用。**解法**：把共用部分提到 `components/` 或 `lib/`，或由上层传入。

> **审核怎么查**：`npx madge --circular src/` 或构建时的 warning。

### 15.3 i18n / 文案

| 规则 | 说明 |
|---|---|
| **不散落硬编码字符串** | 至少集中到一个 `constants/strings.ts`（现阶段不引 i18n 库，但结构要留） |
| **错误文案不直接用后端 `message`** | 后端 message 可能含内部信息；前端按 `error` code 映射自己的文案 |
| **不用文案做逻辑判断** | 不 `if (text === '成功')` |
| **数字 / 日期格式化** | 用 `Intl.NumberFormat` / `Intl.DateTimeFormat`，不手拼 |

```ts
// ❌ 散落
<div>加载失败，请重试</div>

// ✅ 集中
import { MSG } from '@/constants/strings'
<div>{MSG.loadFailed}</div>
```

### 15.4 错误边界与降级

§5.4 ⑤ 已要求「路由级至少一处 `ErrorBoundary`」。补充具体做法：

| 层级 | 作用 |
|---|---|
| **根级** | 兜底，防止整页白屏 |
| **路由级** | 单个页面崩掉不影响其他页面 |
| **第三方组件外** | 图表 / 富文本等易崩组件单独包 |

```tsx
<ErrorBoundary fallback={<ErrorPage />}>
  <Suspense fallback={<Skeleton />}>
    <Routes>...</Routes>
  </Suspense>
</ErrorBoundary>
```

**降级原则**：能局部降级就不要整页替换（一个图表挂了不该让整个页面不可用）。
