import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { examples } from '../contracts/examples'
import { api } from '../api'
import { isPresentAt, useGame } from './game'

vi.mock('../gps', () => ({
  useGps: () => ({ status: 'granted', reading: null }),
}))

vi.mock('./visits', () => ({
  useVisits: () => ({
    currentHex: 'hex-x',
    lastVisit: null,
    acceptedVisit: null,
    sendVisit: vi.fn(),
  }),
}))

vi.mock('../api', () => ({
  api: {
    getMe: vi.fn().mockResolvedValue(null),
    getZorki: vi.fn().mockResolvedValue([]),
    getRevealed: vi.fn().mockResolvedValue({ hexes: [] }),
    getEvents: vi.fn().mockResolvedValue([]),
    getTerritory: vi.fn().mockResolvedValue([]),
  },
}))

describe('game state', () => {
  beforeEach(() => {
    vi.mocked(api.getMe).mockResolvedValue(examples.me)
    vi.mocked(api.getZorki).mockResolvedValue(examples.zorki)
    vi.mocked(api.getRevealed).mockResolvedValue(examples.revealed)
    vi.mocked(api.getEvents).mockResolvedValue(examples.events)
    vi.mocked(api.getTerritory).mockResolvedValue(examples.territory)
    vi.clearAllMocks()
  })

  afterEach(() => vi.useRealTimers())

  it('treats an accepted visit as present for 2 minutes', () => {
    const accepted = { hex: 'hex-x', at: 60_000 }
    expect(isPresentAt('hex-x', accepted, 179_999)).toBe(true)
    expect(isPresentAt('hex-x', accepted, 180_000)).toBe(false)
    expect(isPresentAt('hex-other', accepted, 120_000)).toBe(false)
  })

  it('refreshes game data manually after an action and every 30 seconds', async () => {
    vi.useFakeTimers()
    const { result } = renderHook(() => useGame())
    expect(result.current.currentHex).toBe('hex-x')
    expect(result.current.gpsStatus).toBe('granted')

    await act(async () => {
      await result.current.refresh()
    })
    expect(result.current.me).toEqual(examples.me)
    expect(result.current.territory).toEqual(examples.territory)
    expect(api.getMe).toHaveBeenCalledTimes(2)
    expect(api.getTerritory).toHaveBeenCalledTimes(2)

    const updatedMe = { ...examples.me, balance: examples.me.balance + 1 }
    const updatedTerritory = examples.territory.slice(0, 1)
    vi.mocked(api.getMe).mockResolvedValue(updatedMe)
    vi.mocked(api.getTerritory).mockResolvedValue(updatedTerritory)
    await act(async () => {
      await result.current.refresh()
    })
    expect(result.current.me).toEqual(updatedMe)
    expect(result.current.territory).toEqual(updatedTerritory)

    await act(async () => vi.advanceTimersByTimeAsync(30_000))
    expect(api.getMe).toHaveBeenCalledTimes(4)
    expect(api.getTerritory).toHaveBeenCalledTimes(4)
  })
})
