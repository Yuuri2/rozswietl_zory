import { useEffect, useState } from 'react'
import { CircleMarker, MapContainer, Polygon, TileLayer, Tooltip } from 'react-leaflet'
import { api } from '../api'
import type { GameMapProps } from '../contracts/game'
import type { HexId } from '../contracts/types'
import { useLocationControls } from '../gps'
import { getFogHexes, hexToCenter, hexToPolygon } from '../geo'
import { CaptureEmbers } from './CaptureEmbers'
import { HexClickSelect } from './HexClickSelect'
import { LocateButton } from './LocateButton'
import { MapBounds } from './MapBounds'
import { PlayerMarker } from './PlayerMarker'
import { TerritoryLayer } from './TerritoryLayer'

export function GameMap({ game, selectedHex, onSelectHex }: GameMapProps) {
  const [cells, setCells] = useState<HexId[]>([])
  const location = useLocationControls()

  useEffect(() => {
    let active = true
    api.getHexes().then((grid) => {
      if (active) setCells(grid.cells)
    }).catch((error: unknown) => {
      if (active) console.error('Failed to load map hexes', error)
    })
    return () => {
      active = false
    }
  }, [])

  const now = Date.now()
  const fogHexes = getFogHexes(cells, game.revealed, now)
  const collected = new Set(game.me ? Object.keys(game.me.collection) : [])

  return (
    <div className="game-map" aria-label="Mapa Żor">
      <MapContainer center={[50.044, 18.692]} zoom={14} minZoom={12} maxBoundsViscosity={1} scrollWheelZoom>
        <MapBounds cells={cells} />
        <HexClickSelect cells={cells} onSelectHex={onSelectHex} />
        <TileLayer
          attribution="© OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {fogHexes.map((hex) => (
          <Polygon
            key={`fog-${hex}`}
            positions={hexToPolygon(hex)}
            pathOptions={{ color: '#11142b', fillColor: '#11142b', fillOpacity: 0.78, opacity: 0.5 }}
            eventHandlers={{ click: () => onSelectHex(hex) }}
          />
        ))}

        {game.zorki.map((zorek) => (
          <CircleMarker
            key={`zorek-${zorek.id}`}
            center={[zorek.lat, zorek.lng]}
            radius={9}
            bubblingMouseEvents={false}
            pathOptions={{
              color: '#ffb020',
              fillColor: collected.has(zorek.id) ? '#3ecf8e' : '#ffb020',
              fillOpacity: 1,
            }}
            eventHandlers={{ click: () => onSelectHex(zorek.hex) }}
          >
            <Tooltip>{collected.has(zorek.id) ? 'Żorek odebrany' : zorek.name}</Tooltip>
          </CircleMarker>
        ))}

        <TerritoryLayer territory={game.territory} onSelectHex={onSelectHex} />
        <CaptureEmbers territory={game.territory} />

        {game.events.map((event) => (
          <CircleMarker
            key={`event-${event.hex}`}
            center={hexToCenter(event.hex)}
            radius={12}
            bubblingMouseEvents={false}
            pathOptions={{ color: '#ffffff', fillColor: '#e4572e', fillOpacity: 0.95 }}
            eventHandlers={{ click: () => onSelectHex(event.hex) }}
          >
            <Tooltip>
              {event.title} · ×{event.multiplier} · +{event.rewardPoints} pkt
              <br />
              {event.description}
            </Tooltip>
          </CircleMarker>
        ))}

        <PlayerMarker position={game.position} follow={location.mode === 'simulation'} />
        <LocateButton position={game.position} />

        {selectedHex !== null && (
          <Polygon
            positions={hexToPolygon(selectedHex)}
            pathOptions={{ color: '#ffb020', fillOpacity: 0.12, weight: 3 }}
          />
        )}
      </MapContainer>
    </div>
  )
}
