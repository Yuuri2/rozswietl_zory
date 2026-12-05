import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, vi } from 'vitest'
import { useBursts } from './bursts'

describe('useBursts', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('adds fired items with unique ids and removes them after the lifetime', () => {
    const { result } = renderHook(() => useBursts<{ name: string }>(1000, 5))

    act(() => result.current.fire([{ name: 'a' }, { name: 'b' }]))
    expect(result.current.bursts.map((b) => b.name)).toEqual(['a', 'b'])
    expect(new Set(result.current.bursts.map((b) => b.id)).size).toBe(2)

    act(() => vi.advanceTimersByTime(999))
    expect(result.current.bursts).toHaveLength(2)
    act(() => vi.advanceTimersByTime(1))
    expect(result.current.bursts).toEqual([])
  })

  it('keeps only the newest items over the limit', () => {
    const { result } = renderHook(() => useBursts<{ n: number }>(1000, 3))

    act(() => result.current.fire([{ n: 1 }, { n: 2 }]))
    act(() => result.current.fire([{ n: 3 }, { n: 4 }]))

    expect(result.current.bursts.map((b) => b.n)).toEqual([2, 3, 4])
  })

  it('removes each batch on its own schedule', () => {
    const { result } = renderHook(() => useBursts<{ n: number }>(1000, 5))

    act(() => result.current.fire([{ n: 1 }]))
    act(() => vi.advanceTimersByTime(500))
    act(() => result.current.fire([{ n: 2 }]))
    act(() => vi.advanceTimersByTime(500))

    expect(result.current.bursts.map((b) => b.n)).toEqual([2])
  })

  it('ignores an empty batch and clears pending timers on unmount', () => {
    const { result, unmount } = renderHook(() => useBursts<{ n: number }>(1000, 5))

    act(() => result.current.fire([]))
    expect(vi.getTimerCount()).toBe(0)
    act(() => result.current.fire([{ n: 1 }]))
    expect(vi.getTimerCount()).toBe(1)

    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })
})
