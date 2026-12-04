import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { requestWakeLock, useGps, useWakeLock } from '.'

describe('GPS', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('watches high-accuracy location and stores a successful reading', () => {
    let successCallback: (position: {
      coords: { latitude: number; longitude: number; accuracy: number }
      timestamp: number
    }) => void = () => {}
    const geolocation = {
      watchPosition: vi.fn((success) => {
        successCallback = success
        return 12
      }),
      clearWatch: vi.fn(),
    }
    Object.defineProperty(navigator, 'geolocation', { configurable: true, value: geolocation })

    const { result, unmount } = renderHook(() => useGps())
    expect(geolocation.watchPosition).toHaveBeenCalledWith(
      expect.any(Function),
      expect.any(Function),
      expect.objectContaining({ enableHighAccuracy: true }),
    )
    act(() => successCallback({
      coords: { latitude: 50.04, longitude: 18.69, accuracy: 30 },
      timestamp: 1234,
    }))

    expect(result.current.status).toBe('granted')
    expect(result.current.reading).toEqual({
      lat: 50.04,
      lng: 18.69,
      accuracy: 30,
      timestamp: 1234,
    })
    unmount()
    expect(geolocation.clearWatch).toHaveBeenCalledWith(12)
  })

  it('denies location and reports denied status', () => {
    let errorCallback: (error: { code: number; PERMISSION_DENIED: number }) => void = () => {}
    const geolocation = {
      watchPosition: vi.fn((_success, error) => {
        errorCallback = error
        return 7
      }),
      clearWatch: vi.fn(),
    }
    Object.defineProperty(navigator, 'geolocation', { configurable: true, value: geolocation })

    const { result } = renderHook(() => useGps())
    act(() => errorCallback({ code: 1, PERMISSION_DENIED: 1 }))

    expect(result.current.status).toBe('denied')
  })

  it('does not throw when Wake Lock is unavailable', async () => {
    vi.stubGlobal('navigator', {})
    await expect(requestWakeLock()).resolves.toBeNull()
  })

  it('requests and releases Wake Lock while GPS is active', async () => {
    const release = vi.fn().mockResolvedValue(undefined)
    const request = vi.fn().mockResolvedValue({ release })
    vi.stubGlobal('navigator', { wakeLock: { request } })

    const { unmount } = renderHook(() => useWakeLock(true))
    await act(async () => {})

    expect(request).toHaveBeenCalledWith('screen')
    unmount()
    expect(release).toHaveBeenCalledOnce()
  })
})
