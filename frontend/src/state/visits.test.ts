import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { examples } from '../contracts/examples'
import type { PositionReading } from '../contracts/types'
import { useVisits } from './visits'

vi.mock('../api', () => ({
  api: {
    visit: vi.fn().mockResolvedValue(examples.visit),
  },
}))

import { api } from '../api'

describe('visit tracking', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('sends on entry, not after 30 seconds in the same hex, and again at 60 seconds', async () => {
    vi.useFakeTimers()
    const reading: PositionReading = {
      lat: 50.047444,
      lng: 18.692333,
      accuracy: 30,
      timestamp: 1000,
    }
    const { rerender } = renderHook(({ reading }) => useVisits(reading), {
      initialProps: { reading },
    })
    await act(async () => {})
    expect(api.visit).toHaveBeenCalledTimes(1)

    await act(async () => vi.advanceTimersByTimeAsync(30_000))
    rerender({
      reading: { ...reading, timestamp: 31_000 },
    })
    expect(api.visit).toHaveBeenCalledTimes(1)

    await act(async () => vi.advanceTimersByTimeAsync(30_000))
    rerender({
      reading: { ...reading, timestamp: 61_000 },
    })
    expect(api.visit).toHaveBeenCalledTimes(2)
  })

  it('sends again after 60 seconds even if the GPS reading itself has not changed', async () => {
    vi.useFakeTimers()
    const reading: PositionReading = {
      lat: 50.047444,
      lng: 18.692333,
      accuracy: 30,
      timestamp: 1000,
    }
    renderHook(() => useVisits(reading))
    await act(async () => {})
    expect(api.visit).toHaveBeenCalledTimes(1)

    await act(async () => vi.advanceTimersByTimeAsync(60_000))

    expect(api.visit).toHaveBeenCalledTimes(2)
  })

  it('keeps the 60-second interval despite frequent GPS readings in the same hex', async () => {
    vi.useFakeTimers()
    const reading: PositionReading = {
      lat: 50.047444,
      lng: 18.692333,
      accuracy: 30,
      timestamp: 1000,
    }
    const { rerender } = renderHook(({ reading }) => useVisits(reading), {
      initialProps: { reading },
    })
    await act(async () => {})

    for (let second = 10; second <= 50; second += 10) {
      await act(async () => vi.advanceTimersByTimeAsync(10_000))
      rerender({
        reading: { ...reading, timestamp: 1000 + second * 1000 },
      })
    }
    await act(async () => vi.advanceTimersByTimeAsync(10_000))

    expect(api.visit).toHaveBeenCalledTimes(2)
  })

  it('ignores accuracy above 50 meters', () => {
    renderHook(() => useVisits({
      lat: 50,
      lng: 18,
      accuracy: 80,
      timestamp: 1000,
    }))
    expect(api.visit).not.toHaveBeenCalled()
  })
})
