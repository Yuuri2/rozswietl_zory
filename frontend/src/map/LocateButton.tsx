import { DomEvent } from 'leaflet'
import { useEffect, useRef } from 'react'
import { useMap } from 'react-leaflet'
import type { PositionReading } from '../contracts/types'
import t from '../texts/pl'

/** Zoom po kliknięciu „Pokaż mnie”: lekkie przybliżenie, nigdy oddalenie. */
export const LOCATE_ZOOM = 16

/** Kontrolka mapy (prawy górny róg): przelot kamery do gracza z lekkim przybliżeniem. */
export function LocateButton({ position }: { position: PositionReading | null }) {
  const map = useMap()
  const container = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!container.current) return
    DomEvent.disableClickPropagation(container.current)
    DomEvent.disableScrollPropagation(container.current)
  }, [])

  function locate() {
    if (!position) return
    map.flyTo([position.lat, position.lng], Math.max(map.getZoom(), LOCATE_ZOOM), { duration: 0.8 })
  }

  const label = position ? t.map.locateMe : t.map.noLocation
  return (
    <div className="leaflet-top leaflet-right">
      <div ref={container} className="leaflet-control leaflet-bar locate-control">
        <button type="button" onClick={locate} disabled={!position} aria-label={label} title={label}>
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <circle cx="12" cy="12" r="6" />
            <circle cx="12" cy="12" r="2" fill="currentColor" stroke="none" />
            <path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
          </svg>
        </button>
      </div>
    </div>
  )
}
