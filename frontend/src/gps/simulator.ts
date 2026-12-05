import { useEffect, useRef, useState } from 'react'
import type { HexId, PositionReading } from '../contracts/types'
import { hexToCenter, positionToHex } from '../geo'

const CITY_CENTER: [number, number] = [50.044, 18.692]
const METERS_PER_DEGREE = 111_320
const MAX_FRAME_DELTA_MS = 250
const PUBLISH_INTERVAL_MS = 80
const ARROW_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'])

export function getSimulationStartPosition(cells: readonly HexId[], resolution: number): PositionReading | null {
  if (cells.length === 0) return null

  const centerHex = positionToHex(CITY_CENTER[0], CITY_CENTER[1], resolution)
  const [lat, lng] = cells.includes(centerHex)
    ? CITY_CENTER
    : hexToCenter(cells.reduce((closest, cell) => (
      distanceFromCityCenter(cell) < distanceFromCityCenter(closest) ? cell : closest
    )))

  return { lat, lng, accuracy: 5, timestamp: Date.now() }
}

function distanceFromCityCenter(hex: HexId): number {
  const [lat, lng] = hexToCenter(hex)
  const lngScale = Math.cos((CITY_CENTER[0] * Math.PI) / 180)
  return (lat - CITY_CENTER[0]) ** 2 + ((lng - CITY_CENTER[1]) * lngScale) ** 2
}

export function advanceSimulationPosition(
  reading: PositionReading,
  north: number,
  east: number,
  distanceMeters: number,
  cells: ReadonlySet<HexId>,
  resolution: number,
  timestamp = Date.now(),
): PositionReading {
  const directionLength = Math.hypot(north, east)
  if (directionLength === 0 || distanceMeters <= 0) return reading

  const normalizedNorth = north / directionLength
  const normalizedEast = east / directionLength
  const metersPerLongitudeDegree = METERS_PER_DEGREE * Math.cos((reading.lat * Math.PI) / 180)
  const latitudeDelta = (normalizedNorth * distanceMeters) / METERS_PER_DEGREE
  const longitudeDelta = (normalizedEast * distanceMeters) / metersPerLongitudeDegree
  const positionAt = (fraction: number): PositionReading => ({
    lat: reading.lat + latitudeDelta * fraction,
    lng: reading.lng + longitudeDelta * fraction,
    accuracy: reading.accuracy,
    timestamp,
  })
  const isInCity = (fraction: number) => {
    const candidate = positionAt(fraction)
    return cells.has(positionToHex(candidate.lat, candidate.lng, resolution))
  }

  if (isInCity(1)) return positionAt(1)

  let validFraction = 0
  let invalidFraction = 1
  for (let iteration = 0; iteration < 12; iteration += 1) {
    const midpoint = (validFraction + invalidFraction) / 2
    if (isInCity(midpoint)) validFraction = midpoint
    else invalidFraction = midpoint
  }

  return validFraction === 0 ? reading : positionAt(validFraction)
}

export function useSimulatedLocation(
  active: boolean,
  initialPosition: PositionReading | null,
  cells: ReadonlySet<HexId>,
  resolution: number,
  speedKmh: number,
): PositionReading | null {
  const [reading, setReading] = useState<PositionReading | null>(null)
  const readingRef = useRef<PositionReading | null>(null)

  useEffect(() => {
    if (readingRef.current || !initialPosition) return
    readingRef.current = initialPosition
    setReading(initialPosition)
  }, [initialPosition])

  useEffect(() => {
    if (!active || !readingRef.current) return

    const heldKeys = new Set<string>()
    let animationFrame = 0
    let previousFrameTime: number | null = null
    let lastPublishedAt = Number.NEGATIVE_INFINITY

    const publishCurrentPosition = (frameTime = performance.now()) => {
      if (!readingRef.current) return
      setReading(readingRef.current)
      lastPublishedAt = frameTime
    }

    const isInteractiveTarget = (target: EventTarget | null) =>
      target instanceof Element &&
      target.closest('input, textarea, select, button, a, [contenteditable="true"], [role="slider"]') !== null

    const onKeyDown = (event: KeyboardEvent) => {
      if (!ARROW_KEYS.has(event.code) || isInteractiveTarget(event.target)) return
      event.preventDefault()
      event.stopPropagation()
      heldKeys.add(event.code)
    }

    const onKeyUp = (event: KeyboardEvent) => {
      if (!ARROW_KEYS.has(event.code)) return
      heldKeys.delete(event.code)
      if (!isInteractiveTarget(event.target)) {
        event.preventDefault()
        event.stopPropagation()
      }
      publishCurrentPosition()
    }

    const onWindowBlur = () => {
      heldKeys.clear()
      publishCurrentPosition()
    }

    const tick = (frameTime: number) => {
      if (previousFrameTime !== null) {
        const elapsed = frameTime - previousFrameTime
        if (heldKeys.size > 0 && elapsed > 0 && elapsed <= MAX_FRAME_DELTA_MS && readingRef.current) {
          const north = Number(heldKeys.has('ArrowUp')) - Number(heldKeys.has('ArrowDown'))
          const east = Number(heldKeys.has('ArrowRight')) - Number(heldKeys.has('ArrowLeft'))
          const distanceMeters = speedKmh * (1000 / 3600) * (elapsed / 1000)
          const nextReading = advanceSimulationPosition(
            readingRef.current,
            north,
            east,
            distanceMeters,
            cells,
            resolution,
          )
          if (nextReading !== readingRef.current) {
            readingRef.current = nextReading
            if (frameTime - lastPublishedAt >= PUBLISH_INTERVAL_MS) publishCurrentPosition(frameTime)
          }
        }
      }
      previousFrameTime = frameTime
      animationFrame = window.requestAnimationFrame(tick)
    }

    document.addEventListener('keydown', onKeyDown, true)
    document.addEventListener('keyup', onKeyUp, true)
    window.addEventListener('blur', onWindowBlur)
    animationFrame = window.requestAnimationFrame(tick)

    return () => {
      window.cancelAnimationFrame(animationFrame)
      document.removeEventListener('keydown', onKeyDown, true)
      document.removeEventListener('keyup', onKeyUp, true)
      window.removeEventListener('blur', onWindowBlur)
      heldKeys.clear()
    }
  }, [active, cells, resolution, speedKmh])

  return reading
}
