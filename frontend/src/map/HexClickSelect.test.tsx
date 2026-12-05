import { render } from '@testing-library/react'
import type { LeafletMouseEvent } from 'leaflet'
import { vi } from 'vitest'
import { examples } from '../contracts/examples'
import { hexToCenter } from '../geo'
import { HexClickSelect, hexAtPoint } from './HexClickSelect'

const handlers = vi.hoisted(() => ({ current: {} as Record<string, (e: LeafletMouseEvent) => void> }))

vi.mock('react-leaflet', () => ({
  useMapEvents: (h: Record<string, (e: LeafletMouseEvent) => void>) => {
    handlers.current = h
  },
}))

const click = (lat: number, lng: number) => handlers.current.click({ latlng: { lat, lng } } as LeafletMouseEvent)

describe('HexClickSelect', () => {
  const [hex] = examples.hexes.cells

  it('hexAtPoint: punkt w heksie siatki → ten heks, punkt poza Żorami → null', () => {
    const cells = new Set([hex])
    const [lat, lng] = hexToCenter(hex)
    expect(hexAtPoint(cells, lat, lng)).toBe(hex)
    expect(hexAtPoint(cells, 52.2297, 21.0122)).toBeNull()
  })

  it('kliknięcie w odkryty wolny heks wybiera go (R10), kliknięcie poza siatką nic nie robi', () => {
    const onSelectHex = vi.fn()
    render(<HexClickSelect cells={[hex]} onSelectHex={onSelectHex} />)

    const [lat, lng] = hexToCenter(hex)
    click(lat, lng)
    expect(onSelectHex).toHaveBeenCalledExactlyOnceWith(hex)

    click(52.2297, 21.0122)
    expect(onSelectHex).toHaveBeenCalledTimes(1)
  })
})
