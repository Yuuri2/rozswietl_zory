import { useContext } from 'react'
import { LocationContext, type LocationContextValue } from './location-context'

const DISABLED_LOCATION: LocationContextValue = {
  demoEnabled: false,
  mode: 'gps',
  setMode: () => {},
  speedKmh: 100,
  setSpeedKmh: () => {},
  status: 'pending',
  reading: null,
  gridError: false,
}

export function useLocationControls(): LocationContextValue {
  return useContext(LocationContext) ?? DISABLED_LOCATION
}
