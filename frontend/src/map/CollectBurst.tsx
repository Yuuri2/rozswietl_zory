import { divIcon } from 'leaflet'
import { useEffect, useMemo } from 'react'
import { Marker } from 'react-leaflet'
import { ZOREK_COLLECTED_EVENT, type ZorekCollectedDetail } from '../api/events'
import type { Zorek } from '../contracts/types'
import t from '../texts/pl'
import { useBursts } from './bursts'
import { ZOREK_FLAME_SVG } from './ZorekMarker'

/** Czas animacji odbioru (musi pasować do `collect-*` w app.css). */
export const COLLECT_MS = 1800
const MAX_COLLECTS = 6
const SPARKS = 10

function sparksHtml(): string {
  return Array.from({ length: SPARKS }, (_, i) => {
    const angle = (i / SPARKS) * Math.PI * 2
    const dx = Math.round(Math.cos(angle) * 30)
    const dy = Math.round(Math.sin(angle) * 30)
    return `<span class="collect-spark" style="--dx:${dx}px;--dy:${dy}px;--i:${i}"></span>`
  }).join('')
}

const SPARKS_HTML = sparksHtml()

export function collectBurstHtml(points: number, firstTime: boolean): string {
  const first = firstTime ? `<span class="collect-first">${t.hex.collectedFirstTime}</span>` : ''
  return `<span class="collect-ring"></span><span class="collect-flare">${ZOREK_FLAME_SVG}</span>${SPARKS_HTML}`
    + `<span class="collect-points">${t.hex.collected(points)}</span>${first}`
}

/** Animacja odbioru Żorka na mapie: błysk płomyczka, pierścień światła, iskry i unoszące się „+N pkt”. */
export function CollectBurst({ zorki }: { zorki: Zorek[] }) {
  const { bursts, fire } = useBursts<ZorekCollectedDetail>(COLLECT_MS, MAX_COLLECTS)

  useEffect(() => {
    const onCollected = (event: Event) => fire([(event as CustomEvent<ZorekCollectedDetail>).detail])
    window.addEventListener(ZOREK_COLLECTED_EVENT, onCollected)
    return () => window.removeEventListener(ZOREK_COLLECTED_EVENT, onCollected)
  }, [fire])

  const byId = useMemo(() => new Map(zorki.map((zorek) => [zorek.id, zorek])), [zorki])

  return (
    <>
      {bursts.map((burst) => {
        const zorek = byId.get(burst.zorekId)
        if (!zorek) return null
        return (
          <Marker
            key={`collect-${burst.id}`}
            position={[zorek.lat, zorek.lng]}
            icon={divIcon({ className: 'collect-burst', html: collectBurstHtml(burst.points, burst.firstTime), iconSize: [0, 0] })}
            interactive={false}
            keyboard={false}
            zIndexOffset={1000}
          />
        )
      })}
    </>
  )
}
