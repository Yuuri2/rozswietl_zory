import { useEffect, useState } from 'react'
import type { GpsStatus, PositionReading } from '../contracts/types'

export interface GpsState {
  status: GpsStatus
  reading: PositionReading | null
}

export function useGpsSource(enabled: boolean): GpsState {
  const [status, setStatus] = useState<GpsStatus>('pending')
  const [reading, setReading] = useState<PositionReading | null>(null)

  useWakeLock(enabled && status === 'granted')

  useEffect(() => {
    if (!enabled) {
      setStatus('pending')
      setReading(null)
      return
    }

    if (!navigator.geolocation) {
      setStatus('unavailable')
      return
    }

    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        setStatus('granted')
        setReading({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          accuracy: position.coords.accuracy,
          timestamp: position.timestamp,
        })
      },
      (error) => {
        setStatus(error.code === error.PERMISSION_DENIED ? 'denied' : 'unavailable')
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 },
    )

    return () => navigator.geolocation.clearWatch(watchId)
  }, [enabled])

  return { status, reading }
}

interface WakeLockHandle {
  release(): Promise<void>
}

interface WakeLockApi {
  request(type: 'screen'): Promise<WakeLockHandle>
}

async function requestWakeLockHandle(): Promise<WakeLockHandle | null> {
  const wakeLock = (navigator as Navigator & { wakeLock?: WakeLockApi }).wakeLock
  if (!wakeLock) return null
  try {
    return await wakeLock.request('screen')
  } catch (error) {
    console.error('Failed to acquire screen Wake Lock', error)
    return null
  }
}

export async function requestWakeLock(): Promise<WakeLockHandle | null> {
  return requestWakeLockHandle()
}

export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active) return

    let activeRequest = true
    let lock: WakeLockHandle | null = null
    void requestWakeLockHandle().then((acquiredLock) => {
      if (!acquiredLock) return
      if (!activeRequest) {
        void acquiredLock.release().catch((error: unknown) => console.error('Failed to release screen Wake Lock', error))
        return
      }
      lock = acquiredLock
    })

    return () => {
      activeRequest = false
      if (lock) {
        void lock.release().catch((error: unknown) => console.error('Failed to release screen Wake Lock', error))
      }
    }
  }, [active])
}
