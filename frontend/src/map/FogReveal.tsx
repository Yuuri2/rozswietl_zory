import { gridDistance } from 'h3-js'
import { useEffect, useRef } from 'react'
import { Polygon } from 'react-leaflet'
import type { HexId } from '../contracts/types'
import { hexToPolygon } from '../geo'
import { useBursts } from './bursts'

/** Czas jednej animacji odkrycia, bez opóźnienia kaskady (musi pasować do `fog-lift`/`reveal-glow` w app.css). */
export const REVEAL_MS = 1400
/** Krok kaskady: heks o 1 dalej od gracza zaczyna o tyle później. */
export const REVEAL_STEP_MS = 120
export const MAX_REVEALS = 12
const MAX_RING = 3

export interface Reveal {
  hex: HexId
  delay: number
}

function cascadeDelay(from: HexId | null, hex: HexId): number {
  if (from === null) return 0
  try {
    return Math.min(gridDistance(from, hex), MAX_RING) * REVEAL_STEP_MS
  } catch {
    return 0 // h3 nie liczy odległości przez pięciokąty ani między odległymi komórkami
  }
}

/**
 * Wykrywa heksy, które wyszły z mgły od poprzedniego stanu. Pierwszy niepusty stan tylko zapamiętuje (start mapy,
 * doładowanie siatki); heksy wracające do mgły nie dają efektu.
 */
export function useFogReveals(fogHexes: HexId[], from: HexId | null) {
  const { bursts, fire } = useBursts<Reveal>(REVEAL_MS + MAX_RING * REVEAL_STEP_MS, MAX_REVEALS)
  const previous = useRef<Set<HexId> | null>(null)
  const key = fogHexes.join(',')

  useEffect(() => {
    const current = new Set(key === '' ? [] : key.split(','))
    const before = previous.current
    if (current.size === 0 && before === null) return
    previous.current = current
    if (before === null) return
    const lifted = [...before].filter((hex) => !current.has(hex))
    fire(lifted.slice(-MAX_REVEALS).map((hex) => ({ hex, delay: cascadeDelay(from, hex) })))
  }, [key, from, fire])

  return bursts
}

/** Animacja odkrywania: mgła kurczy się do środka heksa, a ciepłe światło rozchodzi się od środka do jego granic. */
export function FogReveal({ fogHexes, from }: { fogHexes: HexId[]; from: HexId | null }) {
  const reveals = useFogReveals(fogHexes, from)
  return (
    <>
      {reveals.map((reveal) => (
        <Polygon
          key={`reveal-glow-${reveal.id}`}
          positions={hexToPolygon(reveal.hex)}
          interactive={false}
          pathOptions={{
            className: `hex-reveal-glow reveal-delay-${reveal.delay / REVEAL_STEP_MS}`,
            color: '#ffd166', fillColor: '#ffd166', fillOpacity: 0.55, weight: 2,
          }}
        />
      ))}
      {reveals.map((reveal) => (
        <Polygon
          key={`fog-lift-${reveal.id}`}
          positions={hexToPolygon(reveal.hex)}
          interactive={false}
          pathOptions={{
            className: `fog-lift reveal-delay-${reveal.delay / REVEAL_STEP_MS}`,
            color: '#11142b', fillColor: '#11142b', fillOpacity: 0.78, opacity: 0.5,
          }}
        />
      ))}
    </>
  )
}
