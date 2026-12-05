import { useEffect, useRef } from 'react'
import { Circle, CircleMarker, useMap } from 'react-leaflet'
import type { PositionReading } from '../contracts/types'

const PLAYER_COLOR = '#4285f4'

/** Pozycja gracza: kropka i krąg dokładności GPS. Przy pierwszym odczycie mapa przesuwa się na gracza. */
export function PlayerMarker({ position, follow = false }: { position: PositionReading | null; follow?: boolean }) {
  const map = useMap()
  const centered = useRef(false)

  useEffect(() => {
    if (!position) return
    if (follow) {
      centered.current = true
      map.panTo([position.lat, position.lng])
      return
    }
    if (centered.current) return
    centered.current = true
    map.panTo([position.lat, position.lng])
  }, [follow, map, position])

  if (!position) return null
  const center: [number, number] = [position.lat, position.lng]
  return (
    <>
      <Circle
        center={center}
        radius={position.accuracy}
        interactive={false}
        pathOptions={{ color: PLAYER_COLOR, weight: 1, fillColor: PLAYER_COLOR, fillOpacity: 0.15 }}
      />
      <CircleMarker
        center={center}
        radius={8}
        interactive={false}
        pathOptions={{ color: '#ffffff', weight: 3, fillColor: PLAYER_COLOR, fillOpacity: 1 }}
      />
    </>
  )
}
