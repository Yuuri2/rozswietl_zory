import { createContext } from 'react'
import type { GpsStatus, PositionReading } from '../contracts/types'

export type LocationMode = 'gps' | 'simulation'

export interface LocationContextValue {
  demoEnabled: boolean
  mode: LocationMode
  setMode(mode: LocationMode): void
  speedKmh: number
  setSpeedKmh(speed: number): void
  status: GpsStatus
  reading: PositionReading | null
  gridError: boolean
}

export const LocationContext = createContext<LocationContextValue | null>(null)
