import { cellToBoundary, cellToLatLng, latLngToCell } from 'h3-js'
import type { HexId, IsoDate, RevealedHex } from '../contracts/types'

export type LatLngTuple = [number, number]

export function isHexRevealed(
  hex: HexId,
  revealed: RevealedHex[],
  now: Date | number = Date.now(),
): boolean {
  const timestamp = now instanceof Date ? now.getTime() : now
  const entry = revealed.find((item) => item.hex === hex)
  return entry !== undefined && Date.parse(entry.until) > timestamp
}

export function getFogHexes(
  cells: HexId[],
  revealed: RevealedHex[],
  now: Date | number = Date.now(),
): HexId[] {
  return cells.filter((hex) => !isHexRevealed(hex, revealed, now))
}

export const foggedHexes = getFogHexes

export function hexToPolygon(hex: HexId): LatLngTuple[] {
  return cellToBoundary(hex).map(([lat, lng]) => [lat, lng])
}

export function hexToCenter(hex: HexId): LatLngTuple {
  const [lat, lng] = cellToLatLng(hex)
  return [lat, lng]
}

export function positionToHex(lat: number, lng: number, resolution = 9): HexId {
  return latLngToCell(lat, lng, resolution)
}

export function revealedUntilIsFuture(until: IsoDate, now: Date | number = Date.now()): boolean {
  const timestamp = now instanceof Date ? now.getTime() : now
  return Date.parse(until) > timestamp
}
