import { render } from '@testing-library/react'
import { vi } from 'vitest'
import type { TerritoryHex } from '../contracts/types'
import { TerritoryLayer } from './TerritoryLayer'

vi.mock('react-leaflet', () => ({
  Polygon: ({ pathOptions }: { pathOptions: Record<string, unknown> }) => (
    <div data-testid="territory-polygon" data-color={pathOptions.fillColor} />
  ),
}))

describe('TerritoryLayer', () => {
  it('uses guild color and grey for a player without guild', () => {
    const territory: TerritoryHex[] = [
      {
        hex: '891e059b073ffff',
        guild: { id: 'guild', name: 'Gildia', color: '#e4572e' },
        ownerNick: 'Ada',
        path: null,
        level: 0,
        defense: 50,
        damage: 0,
        shieldUntil: null,
      },
      {
        hex: '891e059b047ffff',
        guild: null,
        ownerNick: 'Bob',
        path: null,
        level: 0,
        defense: 50,
        damage: 0,
        shieldUntil: null,
      },
    ]

    const { getAllByTestId } = render(<TerritoryLayer territory={territory} />)
    expect(getAllByTestId('territory-polygon')[0]).toHaveAttribute('data-color', '#e4572e')
    expect(getAllByTestId('territory-polygon')[1]).toHaveAttribute('data-color', '#808080')
  })
})
