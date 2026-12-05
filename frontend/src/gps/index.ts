import { useContext } from 'react'
import { LocationContext } from './location-context'
import { useGpsSource, type GpsState } from './source'

export { requestWakeLock, useWakeLock } from './source'
export { LocationProvider } from './LocationProvider'
export { useLocationControls } from './useLocationControls'
export type { LocationMode, LocationContextValue } from './location-context'

export function useGps(): GpsState {
  const location = useContext(LocationContext)
  const gps = useGpsSource(location === null)
  return location ?? gps
}
