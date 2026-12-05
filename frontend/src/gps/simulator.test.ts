import { act, renderHook } from '@testing-library/react'
import { gridDisk } from 'h3-js'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { examples } from '../contracts/examples'
import type { PositionReading } from '../contracts/types'
import { hexToCenter, positionToHex } from '../geo'
import { advanceSimulationPosition, getSimulationStartPosition, useSimulatedLocation } from './simulator'

function controlledAnimationFrames() {
  let nextId = 0
  const callbacks = new Map<number, FrameRequestCallback>()
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
    const id = ++nextId
    callbacks.set(id, callback)
    return id
  })
  vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
    callbacks.delete(id)
  })

  return (time: number) => {
    const frame = callbacks.entries().next().value as [number, FrameRequestCallback] | undefined
    if (!frame) throw new Error('Expected a queued animation frame')
    callbacks.delete(frame[0])
    act(() => frame[1](time))
  }
}

function distanceMeters(from: PositionReading, to: PositionReading): number {
  const north = (to.lat - from.lat) * 111_320
  const east = (to.lng - from.lng) * 111_320 * Math.cos((from.lat * Math.PI) / 180)
  return Math.hypot(north, east)
}

describe('demo location simulator', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('starts in the city center when it is in the supplied Żory grid', () => {
    const centerHex = positionToHex(50.044, 18.692, examples.hexes.resolution)

    const start = getSimulationStartPosition(examples.hexes.cells, examples.hexes.resolution)

    expect(start).not.toBeNull()
    expect(examples.hexes.cells).toContain(positionToHex(start!.lat, start!.lng, examples.hexes.resolution))
    if (examples.hexes.cells.includes(centerHex)) {
      expect(start).toMatchObject({ lat: 50.044, lng: 18.692, accuracy: 5 })
    } else {
      const startCell = examples.hexes.cells.find((cell) => {
        const [lat, lng] = hexToCenter(cell)
        return lat === start!.lat && lng === start!.lng
      })
      expect(startCell).toBeDefined()
    }
  })

  it('moves north/east and along a normalized diagonal, while traveled distance scales with speed', () => {
    const initial = getSimulationStartPosition(examples.hexes.cells, examples.hexes.resolution)!
    const center = positionToHex(initial.lat, initial.lng, examples.hexes.resolution)
    const cells = new Set(gridDisk(center, 3))
    const north = advanceSimulationPosition(initial, 1, 0, 100, cells, examples.hexes.resolution, 1)
    const east = advanceSimulationPosition(initial, 0, 1, 100, cells, examples.hexes.resolution, 1)
    const south = advanceSimulationPosition(initial, -1, 0, 100, cells, examples.hexes.resolution, 1)
    const west = advanceSimulationPosition(initial, 0, -1, 100, cells, examples.hexes.resolution, 1)
    const diagonal = advanceSimulationPosition(initial, 1, 1, 100, cells, examples.hexes.resolution, 1)

    expect(north.lat).toBeGreaterThan(initial.lat)
    expect(north.lng).toBe(initial.lng)
    expect(east.lng).toBeGreaterThan(initial.lng)
    expect(south.lat).toBeLessThan(initial.lat)
    expect(west.lng).toBeLessThan(initial.lng)
    expect(diagonal.lat).toBeGreaterThan(initial.lat)
    expect(diagonal.lng).toBeGreaterThan(initial.lng)
    expect(distanceMeters(initial, diagonal)).toBeCloseTo(100, 1)
    expect((diagonal.lat - initial.lat) * 111_320).toBeCloseTo(
      (diagonal.lng - initial.lng) * 111_320 * Math.cos((initial.lat * Math.PI) / 180),
      1,
    )

    const moveDistanceAtSpeed = (speedKmh: number) => {
      const stepFrame = controlledAnimationFrames()
      const { result, unmount } = renderHook(() => useSimulatedLocation(
        true,
        initial,
        cells,
        examples.hexes.resolution,
        speedKmh,
      ))
      act(() => {})
      stepFrame(0)
      act(() => document.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowUp' })))
      stepFrame(100)
      stepFrame(200)
      const distance = distanceMeters(initial, result.current!)
      act(() => document.dispatchEvent(new KeyboardEvent('keyup', { code: 'ArrowUp' })))
      unmount()
      return distance
    }

    const distanceAt1Kmh = moveDistanceAtSpeed(1)
    const distanceAt100Kmh = moveDistanceAtSpeed(100)
    expect(distanceAt1Kmh).toBeGreaterThan(0)
    expect(distanceAt100Kmh / distanceAt1Kmh).toBeCloseTo(100, 0)
  })

  it('clamps a step to the last position inside the supplied city grid', () => {
    const cell = examples.hexes.cells[0]
    const [lat, lng] = hexToCenter(cell)
    const initial: PositionReading = { lat, lng, accuracy: 5, timestamp: 0 }

    const moved = advanceSimulationPosition(initial, 1, 0, 500, new Set([cell]), examples.hexes.resolution, 10)

    expect(positionToHex(moved.lat, moved.lng, examples.hexes.resolution)).toBe(cell)
    expect(distanceMeters(initial, moved)).toBeGreaterThan(0)
    expect(distanceMeters(initial, moved)).toBeLessThan(500)
  })

  it('does not capture arrow keys targeted at inputs or buttons', () => {
    const stepFrame = controlledAnimationFrames()
    const initial = getSimulationStartPosition(examples.hexes.cells, examples.hexes.resolution)!
    const cells = new Set(gridDisk(positionToHex(initial.lat, initial.lng, examples.hexes.resolution), 3))
    const { result, unmount } = renderHook(() => useSimulatedLocation(
      true,
      initial,
      cells,
      examples.hexes.resolution,
      5,
    ))
    act(() => {})
    stepFrame(0)

    const input = document.createElement('input')
    const button = document.createElement('button')
    document.body.append(input, button)
    const inputKey = new KeyboardEvent('keydown', { code: 'ArrowRight', bubbles: true, cancelable: true })
    input.dispatchEvent(inputKey)
    stepFrame(100)
    const buttonKey = new KeyboardEvent('keydown', { code: 'ArrowUp', bubbles: true, cancelable: true })
    button.dispatchEvent(buttonKey)
    stepFrame(200)

    expect(inputKey.defaultPrevented).toBe(false)
    expect(buttonKey.defaultPrevented).toBe(false)
    expect(result.current).toEqual(initial)
    input.remove()
    button.remove()
    unmount()
  })
})
