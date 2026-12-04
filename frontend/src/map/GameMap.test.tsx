import { render, screen, waitFor } from '@testing-library/react'
import { afterEach, vi } from 'vitest'
import { examples } from '../contracts/examples'
import type { GameState } from '../contracts/game'
import { api } from '../api'
import { hexToCenter } from '../geo'
import { GameMap } from './GameMap'

vi.mock('../api', () => ({
  api: {
    getHexes: vi.fn(),
  },
}))

vi.mock('react-leaflet', () => ({
  MapContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  TileLayer: ({ attribution }: { attribution: string }) => <div>{attribution}</div>,
  Polygon: ({ positions }: { positions: unknown }) => <div data-testid="polygon" data-positions={JSON.stringify(positions)} />,
  CircleMarker: ({ children, center }: { children: React.ReactNode; center: [number, number] }) => (
    <div data-testid="circle-marker" data-center={JSON.stringify(center)}>{children}</div>
  ),
  Tooltip: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
}))

describe('GameMap', () => {
  afterEach(() => vi.restoreAllMocks())

  it('renders two fog polygons from three cells, with an event marker visible over a fogged cell', async () => {
    const [revealedHex, foggedEventHex, otherFoggedHex] = examples.hexes.cells.slice(0, 3)
    vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-12-05T12:30:00Z'))
    vi.mocked(api.getHexes).mockResolvedValue({ resolution: 9, cells: [revealedHex, foggedEventHex, otherFoggedHex] })
    const game: GameState = {
      me: null,
      zorki: [],
      revealed: [{ hex: revealedHex, until: '2026-12-05T13:00:00Z' }],
      events: [{
        hex: foggedEventHex,
        multiplier: 3,
        startsAt: '2026-12-05T12:00:00Z',
        endsAt: '2026-12-05T13:00:00Z',
      }],
      territory: [],
      currentHex: null,
      gpsStatus: 'pending',
      isPresent: () => false,
      refresh: async () => {},
    }

    render(<GameMap game={game} selectedHex={null} onSelectHex={vi.fn()} />)

    await waitFor(() => expect(screen.getAllByTestId('polygon')).toHaveLength(2))
    expect(screen.getByText('×3')).toBeInTheDocument()
    expect(screen.getByTestId('circle-marker')).toHaveAttribute(
      'data-center',
      JSON.stringify(hexToCenter(foggedEventHex)),
    )
  })

  it('shows OSM attribution and event multiplier', async () => {
    vi.mocked(api.getHexes).mockResolvedValue(examples.hexes)
    const game: GameState = {
      me: examples.me,
      zorki: examples.zorki,
      revealed: examples.revealed.hexes,
      events: examples.events,
      territory: examples.territory,
      currentHex: null,
      gpsStatus: 'pending',
      isPresent: () => false,
      refresh: async () => {},
    }

    render(<GameMap game={game} selectedHex={null} onSelectHex={vi.fn()} />)

    expect(screen.getByText('© OpenStreetMap contributors')).toBeInTheDocument()
    await waitFor(() => expect(screen.getAllByTestId('polygon').length).toBeGreaterThan(0))
    expect(screen.getByText('×3')).toBeInTheDocument()
  })
})
