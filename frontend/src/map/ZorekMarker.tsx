import { divIcon, type DivIcon } from 'leaflet'
import { Marker, Tooltip } from 'react-leaflet'
import type { HexId, Me, Zorek } from '../contracts/types'

/** Płomyczek Żorka (warstwy: płomień, środek, jądro, buzia). viewBox 36×44, podstawa przy dolnej krawędzi. */
export const ZOREK_FLAME_SVG = `<svg class="zorek-flame" viewBox="0 0 36 44" width="36" height="44" aria-hidden="true">
<path class="zorek-flame-outer" d="M18 1.5C21 9 31.5 15 31.5 28.5C31.5 37 25.5 43 18 43C10.5 43 4.5 37 4.5 28.5C4.5 21 9 16.5 11.5 9.5C13.5 14 15.5 15 18 1.5Z"/>
<path class="zorek-flame-mid" d="M18 12C20.5 18 27 22 27 30.5C27 36.5 23 40.5 18 40.5C13 40.5 9 36.5 9 30.5C9 25 12.5 22 14 18C15.5 20.5 17 19 18 12Z"/>
<path class="zorek-flame-core" d="M18 22C20 26 23.5 28.5 23.5 33C23.5 36.5 21 39 18 39C15 39 12.5 36.5 12.5 33C12.5 28.5 16 26 18 22Z"/>
<circle cx="15.2" cy="31.5" r="1.6" fill="#3a1600"/>
<circle cx="20.8" cy="31.5" r="1.6" fill="#3a1600"/>
<path d="M15.8 35.2Q18 37 20.2 35.2" fill="none" stroke="#3a1600" stroke-width="1.2" stroke-linecap="round"/>
</svg>`

const OWNED_BADGE = `<span class="zorek-badge" aria-hidden="true">✓</span>`

export type ZorekState = 'ready' | 'cooldown'

export function zorekState(zorek: Zorek, me: Me | null, now: number): ZorekState {
  const nextAt = me?.cooldowns[zorek.id]
  return nextAt && Date.parse(nextAt) > now ? 'cooldown' : 'ready'
}

const icons = new Map<string, DivIcon>()

/**
 * Ikona Żorka: nieodkryty (poza kolekcją) przygaszony, odkryty kolorowy ze znaczkiem ✓; odkryty migocze, gdy można
 * go znów odebrać. Cache'owana, żeby nie tworzyć nowej przy każdym renderze mapy.
 */
export function zorekIcon(state: ZorekState, owned: boolean): DivIcon {
  const className = owned
    ? `zorek-icon zorek-icon--owned zorek-icon--${state}`
    : 'zorek-icon zorek-icon--undiscovered'
  let icon = icons.get(className)
  if (!icon) {
    icon = divIcon({
      className,
      html: ZOREK_FLAME_SVG + (owned ? OWNED_BADGE : ''),
      iconSize: [36, 44],
      iconAnchor: [18, 42],
      tooltipAnchor: [0, -34],
    })
    icons.set(className, icon)
  }
  return icon
}

interface ZorekMarkersProps {
  zorki: Zorek[]
  me: Me | null
  now: number
  onSelectHex(hex: HexId): void
}

/** Żorki na mapie jako płomyczki: przygaszone przed pierwszym odbiorem, kolorowe ze znaczkiem ✓ po odkryciu. */
export function ZorekMarkers({ zorki, me, now, onSelectHex }: ZorekMarkersProps) {
  return (
    <>
      {zorki.map((zorek) => {
        const owned = me !== null && zorek.id in me.collection
        return (
          <Marker
            key={`zorek-${zorek.id}`}
            position={[zorek.lat, zorek.lng]}
            icon={zorekIcon(zorekState(zorek, me, now), owned)}
            title={zorek.name}
            eventHandlers={{ click: () => onSelectHex(zorek.hex) }}
          >
            <Tooltip>{owned ? 'Żorek odebrany' : zorek.name}</Tooltip>
          </Marker>
        )
      })}
    </>
  )
}
