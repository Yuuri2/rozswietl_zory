import { Polygon } from 'react-leaflet'
import type { TerritoryHex } from '../contracts/types'
import { hexToPolygon } from '../geo'

export interface TerritoryLayerProps {
  territory: TerritoryHex[]
  onSelectHex?: (hex: string) => void
}

export function TerritoryLayer({ territory, onSelectHex }: TerritoryLayerProps) {
  return (
    <>
      {territory.map((hex) => (
        <Polygon
          key={hex.hex}
          positions={hexToPolygon(hex.hex)}
          pathOptions={{
            color: hex.guild?.color ?? '#808080',
            fillColor: hex.guild?.color ?? '#808080',
            fillOpacity: 0.45,
          }}
          eventHandlers={onSelectHex ? { click: () => onSelectHex(hex.hex) } : undefined}
        />
      ))}
    </>
  )
}
