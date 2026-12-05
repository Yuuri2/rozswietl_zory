import { latLngBounds } from 'leaflet'
import { useEffect } from 'react'
import { useMap } from 'react-leaflet'
import type { HexId } from '../contracts/types'
import { hexesBounds } from '../geo'

/** Ogranicza przesuwanie i oddalanie mapy do siatki heksów Żor (z małym marginesem). */
export function MapBounds({ cells }: { cells: HexId[] }) {
  const map = useMap()

  useEffect(() => {
    const box = hexesBounds(cells)
    if (!box) return
    const bounds = latLngBounds(box).pad(0.05)
    map.setMaxBounds(bounds)
    // Najmniejsze przybliżenie = całe miasto mieści się w oknie; dalej oddalić się nie da.
    map.setMinZoom(map.getBoundsZoom(bounds))
  }, [cells, map])

  return null
}
