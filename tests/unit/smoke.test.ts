/**
 * 单元测试冒烟：验证 vitest 链路本身是通的。
 *
 * 真正的业务用例由 fe-test 角色在需求流水线里补。
 */
import { describe, expect, it } from 'vitest'

describe('测试链路', () => {
  it('vitest 可以运行 TypeScript', () => {
    const sum = (a: number, b: number): number => a + b
    expect(sum(1, 2)).toBe(3)
  })
})
