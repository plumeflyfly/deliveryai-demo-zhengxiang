import { beforeAll, describe, expect, it } from 'vitest'
import i18next from 'i18next'
import '@/i18n'
import { initialState, orderReducer } from '@/state/orderReducer'
import type { AppState, ServiceRequest } from '@/types'

const timePattern = /^\d{2}:\d{2}$/

function service(overrides: Partial<ServiceRequest> = {}): ServiceRequest {
  return { id: 's1', type: '加汤', createdAt: '10:00', status: 'waiting', ...overrides }
}

function stateWith(services: ServiceRequest[]): AppState {
  return { ...initialState, services }
}

const waitingCount = (state: AppState) => state.services.filter((item) => item.status === 'waiting').length

beforeAll(async () => {
  await i18next.changeLanguage('zh')
})

describe('桌边服务取消呼叫 - reducer', () => {
  it('CALL_SERVICE 追加一条 waiting 记录并记录 HH:mm 呼叫时间', () => {
    const next = orderReducer(initialState, { type: 'CALL_SERVICE', service: 'service.broth' })

    expect(next.services).toHaveLength(1)
    expect(next.services[0]).toMatchObject({ type: '加汤', status: 'waiting' })
    expect(next.services[0].createdAt).toMatch(timePattern)
    expect(next.services[0].id).toBeTruthy()
    expect(next.lastMessage).toContain('加汤')
    expect(waitingCount(next)).toBe(1)
  })

  it('CANCEL_SERVICE 仅将目标 waiting 记录置为 cancelled 并写入取消时间', () => {
    const target = service({ id: 'target', type: '加汤' })
    const other = service({ id: 'other', type: '加饮料' })
    const state = stateWith([target, other])

    const next = orderReducer(state, { type: 'CANCEL_SERVICE', id: 'target' })

    expect(next.services[0]).toMatchObject({ id: 'target', status: 'cancelled' })
    expect(next.services[0].cancelledAt).toMatch(timePattern)
    expect(next.services[1]).toEqual(other)
    expect(waitingCount(next)).toBe(1)
    expect(next.lastMessage).toContain('加汤')
    // 原 state 不被就地修改
    expect(state.services[0].status).toBe('waiting')
  })

  it('CANCEL_SERVICE 对已响应记录返回原 state，不改变任何状态', () => {
    const state = stateWith([service({ id: 's1', status: 'responded' })])

    const next = orderReducer(state, { type: 'CANCEL_SERVICE', id: 's1' })

    expect(next).toBe(state)
    expect(waitingCount(next)).toBe(0)
  })

  it('CANCEL_SERVICE 重复取消保持幂等，不更新取消时间或重复递减', () => {
    const first = orderReducer(stateWith([service({ id: 's1' })]), { type: 'CANCEL_SERVICE', id: 's1' })
    const second = orderReducer(first, { type: 'CANCEL_SERVICE', id: 's1' })

    expect(second).toBe(first)
    expect(second.services[0].cancelledAt).toBe(first.services[0].cancelledAt)
    expect(waitingCount(second)).toBe(0)
  })

  it('CANCEL_SERVICE 对不存在的 id 返回原 state', () => {
    const state = stateWith([service({ id: 's1' })])

    expect(orderReducer(state, { type: 'CANCEL_SERVICE', id: 'missing' })).toBe(state)
  })

  it('RESPOND_SERVICES 只推进 waiting 记录，保留已取消记录与取消时间', () => {
    const state = stateWith([
      service({ id: 'waiting-1', type: '加汤', status: 'waiting' }),
      service({ id: 'cancelled-1', type: '加饮料', status: 'cancelled', cancelledAt: '10:05' }),
      service({ id: 'responded-1', type: '买单', status: 'responded' }),
    ])

    const next = orderReducer(state, { type: 'RESPOND_SERVICES' })

    expect(next.services).toEqual([
      service({ id: 'waiting-1', type: '加汤', status: 'responded' }),
      service({ id: 'cancelled-1', type: '加饮料', status: 'cancelled', cancelledAt: '10:05' }),
      service({ id: 'responded-1', type: '买单', status: 'responded' }),
    ])
    expect(waitingCount(next)).toBe(0)
  })

  it('RESPOND_SERVICES 无 waiting 记录时返回原 state', () => {
    const state = stateWith([service({ id: 'cancelled-1', status: 'cancelled', cancelledAt: '10:05' })])

    expect(orderReducer(state, { type: 'RESPOND_SERVICES' })).toBe(state)
  })

  it('RESET 清空包含已取消记录在内的全部呼叫', () => {
    const state = stateWith([
      service({ id: 'cancelled-1', status: 'cancelled', cancelledAt: '10:05' }),
      service({ id: 'waiting-1', status: 'waiting' }),
    ])

    const next = orderReducer(state, { type: 'RESET' })

    expect(next.services).toEqual([])
    expect(waitingCount(next)).toBe(0)
  })
})
