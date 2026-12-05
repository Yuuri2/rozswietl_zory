import { divIcon } from 'leaflet'
import { useEffect, useRef, useState } from 'react'
import { Marker, Polygon } from 'react-leaflet'
import type { HexId, TerritoryHex } from '../contracts/types'
import { hexToCenter, hexToPolygon } from '../geo'

/** Czas życia żaru po przejęciu heksa (musi pasować do animacji w app.css). */
export const EMBER_MS = 1800
/** Najwięcej naraz płonących heksów, żeby masowy refresh nie zalał mapy. */
export const MAX_EMBERS = 12
const SPARKS = 8

export interface Ember {
  hex: HexId
  id: number
}

function ownerKey(hex: TerritoryHex): string {
  return `${hex.guild?.id ?? '-'}|${hex.ownerNick ?? ''}`
}

/**
 * Wykrywa heksy, które zmieniły właściciela (albo zostały zajęte) od poprzedniego stanu terytorium.
 * Pierwszy stan tylko zapamiętuje, żeby przy starcie mapy nic nie płonęło.
 */
export function useCaptureEmbers(territory: TerritoryHex[]): Ember[] {
  const [embers, setEmbers] = useState<Ember[]>([])
  const previous = useRef<Map<HexId, string> | null>(null)
  const nextId = useRef(0)
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>())

  useEffect(() => {
    const current = new Map(territory.map((hex) => [hex.hex, ownerKey(hex)]))
    const before = previous.current
    previous.current = current
    if (before === null) return

    const captured = [...current].filter(([hex, key]) => before.get(hex) !== key).map(([hex]) => hex)
    if (captured.length === 0) return

    const fresh = captured.map((hex) => ({ hex, id: nextId.current++ }))
    setEmbers((list) => [...list, ...fresh].slice(-MAX_EMBERS))
    const ids = new Set(fresh.map((ember) => ember.id))
    const timer = setTimeout(() => {
      timers.current.delete(timer)
      setEmbers((list) => list.filter((ember) => !ids.has(ember.id)))
    }, EMBER_MS)
    timers.current.add(timer)
  }, [territory])

  useEffect(() => {
    const pending = timers.current
    return () => {
      pending.forEach(clearTimeout)
      pending.clear()
    }
  }, [])

  return embers
}

function sparksHtml(): string {
  return Array.from({ length: SPARKS }, (_, i) => {
    const angle = (i / SPARKS) * Math.PI * 2
    const dx = Math.round(Math.cos(angle) * 22)
    const rise = 34 + (i % 3) * 10
    return `<span class="ember-spark" style="--dx:${dx}px;--rise:${rise}px;--i:${i}"></span>`
  }).join('')
}

const sparkIcon = divIcon({ className: 'ember-burst', html: sparksHtml(), iconSize: [0, 0] })

/** Animacja „żaru” na świeżo przejętych heksach: rozżarzony kontur i unoszące się iskry. */
export function CaptureEmbers({ territory }: { territory: TerritoryHex[] }) {
  const embers = useCaptureEmbers(territory)
  return (
    <>
      {embers.map((ember) => (
        <Polygon
          key={`ember-${ember.hex}-${ember.id}`}
          positions={hexToPolygon(ember.hex)}
          interactive={false}
          pathOptions={{ className: 'hex-ember', color: '#ff7a1a', fillColor: '#ff7a1a', fillOpacity: 0.6, weight: 3 }}
        />
      ))}
      {embers.map((ember) => (
        <Marker
          key={`spark-${ember.hex}-${ember.id}`}
          position={hexToCenter(ember.hex)}
          icon={sparkIcon}
          interactive={false}
          keyboard={false}
        />
      ))}
    </>
  )
}
