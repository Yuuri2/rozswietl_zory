import { useMemo } from 'react'
import { useMapEvents } from 'react-leaflet'
import type { HexId } from '../contracts/types'
import { positionToHex } from '../geo'

/** Heks miasta pod klikniętym punktem albo `null` poza siatką Żor. */
export function hexAtPoint(cells: ReadonlySet<HexId>, lat: number, lng: number): HexId | null {
  const hex = positionToHex(lat, lng)
  return cells.has(hex) ? hex : null
}

/**
 * Kliknięcie w mapę wybiera heks pod kursorem. Bez tego odkryty, wolny heks (bez mgły, Żorka, eventu i właściciela)
 * nie ma klikalnego kształtu i nie da się otworzyć jego panelu, np. żeby go przejąć (R10).
 */
export function HexClickSelect({ cells, onSelectHex }: { cells: HexId[]; onSelectHex(hex: HexId): void }) {
  const cellSet = useMemo(() => new Set(cells), [cells])
  useMapEvents({
    click: (e) => {
      const hex = hexAtPoint(cellSet, e.latlng.lat, e.latlng.lng)
      if (hex) onSelectHex(hex)
    },
  })
  return null
}
