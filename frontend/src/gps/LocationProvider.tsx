import { useCallback, useEffect, useMemo, useState, type PropsWithChildren } from 'react'
import { api } from '../api'
import type { HexId } from '../contracts/types'
import { LocationContext, type LocationContextValue, type LocationMode } from './location-context'
import { useGpsSource } from './source'
import { getSimulationStartPosition, useSimulatedLocation } from './simulator'

export function LocationProvider({
  demoEnabled,
  children,
}: PropsWithChildren<{ demoEnabled: boolean }>) {
  const [mode, setModeState] = useState<LocationMode>(demoEnabled ? 'simulation' : 'gps')
  const [speedKmh, setSpeed] = useState(100)
  const [cells, setCells] = useState<HexId[] | null>(null)
  const [resolution, setResolution] = useState(9)
  const [gridError, setGridError] = useState(false)
  const gps = useGpsSource(mode === 'gps')
  const initialPosition = useMemo(
    () => cells ? getSimulationStartPosition(cells, resolution) : null,
    [cells, resolution],
  )
  const validCells = useMemo(() => new Set(cells ?? []), [cells])
  const simulationReading = useSimulatedLocation(
    demoEnabled && mode === 'simulation' && initialPosition !== null,
    initialPosition,
    validCells,
    resolution,
    speedKmh,
  )

  useEffect(() => {
    if (!demoEnabled || mode !== 'simulation' || cells !== null || gridError) return
    let active = true
    void api.getHexes().then((grid) => {
      if (!active) return
      if (grid.cells.length === 0) {
        console.error('Failed to initialize demo location: the city hex grid is empty')
        setGridError(true)
        return
      }
      setResolution(grid.resolution)
      setCells(grid.cells)
    }).catch((error: unknown) => {
      if (!active) return
      console.error('Failed to load demo location grid', error)
      setGridError(true)
    })
    return () => {
      active = false
    }
  }, [cells, demoEnabled, gridError, mode])

  const setMode = useCallback((nextMode: LocationMode) => {
    if (demoEnabled) setModeState(nextMode)
  }, [demoEnabled])

  const setSpeedKmh = useCallback((speed: number) => {
    if (Number.isFinite(speed)) setSpeed(Math.min(100, Math.max(1, Math.round(speed))))
  }, [])

  const value = useMemo<LocationContextValue>(() => {
    const status = mode === 'gps'
      ? gps.status
      : gridError
        ? 'unavailable'
        : simulationReading
          ? 'granted'
          : 'pending'
    return {
      demoEnabled,
      mode,
      setMode,
      speedKmh,
      setSpeedKmh,
      status,
      reading: mode === 'gps' ? gps.reading : simulationReading,
      gridError,
    }
  }, [demoEnabled, gps.reading, gps.status, gridError, mode, setMode, setSpeedKmh, simulationReading, speedKmh])

  return <LocationContext.Provider value={value}>{children}</LocationContext.Provider>
}
