import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, vi } from 'vitest'
import { examples } from '../contracts/examples'
import type { GameState } from '../contracts/game'
import type { GameEvent } from '../contracts/types'
import { LocationContext, type LocationContextValue } from '../gps/location-context'
import { api } from '../api'
import { hexToCenter, hexToPolygon } from '../geo'
import { GameMap } from './GameMap'

vi.mock('../api', () => ({
  api: {
    getHexes: vi.fn(),
  },
}))

const mapMock = vi.hoisted(() => ({
  setMaxBounds: vi.fn(),
  setMinZoom: vi.fn(),
  getBoundsZoom: vi.fn(() => 13),
  panTo: vi.fn(),
  flyTo: vi.fn(),
  getZoom: vi.fn(() => 14),
}))

vi.mock('react-leaflet', () => ({
  useMap: () => mapMock,
  useMapEvents: vi.fn(),
  Circle: ({ center, radius }: { center: [number, number]; radius: number }) => (
    <div data-testid="accuracy-circle" data-center={JSON.stringify(center)} data-radius={radius} />
  ),
  MapContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  TileLayer: ({ attribution }: { attribution: string }) => <div>{attribution}</div>,
  Polygon: ({ positions }: { positions: unknown }) => <div data-testid="polygon" data-positions={JSON.stringify(positions)} />,
  CircleMarker: ({ children, center }: { children: React.ReactNode; center: [number, number] }) => (
    <div data-testid="circle-marker" data-center={JSON.stringify(center)}>{children}</div>
  ),
  Marker: () => <div data-testid="marker" />,
  Tooltip: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
}))

describe('GameMap', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.clearAllMocks()
  })

  it('renders two fog polygons from three cells, with an event marker visible over a fogged cell', async () => {
    const [revealedHex, foggedEventHex, otherFoggedHex] = examples.hexes.cells.slice(0, 3)
    vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-12-05T12:30:00Z'))
    vi.mocked(api.getHexes).mockResolvedValue({ resolution: 9, cells: [revealedHex, foggedEventHex, otherFoggedHex] })
    const game: GameState = {
      me: null,
      zorki: [],
      revealed: [{ hex: revealedHex, until: '2026-12-05T13:00:00Z' }],
      events: [{
        id: 'system:2026-12-05T12:00:00Z:1',
        source: 'SYSTEM',
        hex: foggedEventHex,
        title: 'Wydarzenie',
        description: 'Opis wydarzenia',
        rewardPoints: 60,
        multiplier: 3,
        startsAt: '2026-12-05T12:00:00Z',
        endsAt: '2026-12-05T13:00:00Z',
      }],
      territory: [],
      currentHex: null,
      position: null,
      gpsStatus: 'pending',
      isPresent: () => false,
      refresh: async () => {},
    }

    render(<GameMap game={game} selectedHex={null} onSelectHex={vi.fn()} />)

    await waitFor(() => expect(screen.getAllByTestId('polygon')).toHaveLength(2))
    expect(screen.getByTestId('circle-marker')).toHaveTextContent('×3')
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
      position: null,
      gpsStatus: 'pending',
      isPresent: () => false,
      refresh: async () => {},
    }

    render(<GameMap game={game} selectedHex={null} onSelectHex={vi.fn()} />)

    expect(screen.getByText('© OpenStreetMap contributors')).toBeInTheDocument()
    await waitFor(() => expect(screen.getAllByTestId('polygon').length).toBeGreaterThan(0))
    expect(screen.getAllByTestId('circle-marker')
      .filter((marker) => marker.textContent?.includes('Wydarzenie ×3'))).toHaveLength(1)
  })

  it('labels a system event once with its multiplier and an admin event without one', async () => {
    vi.mocked(api.getHexes).mockResolvedValue({ resolution: 9, cells: [] })
    const [systemEvent] = examples.events
    const adminEvent: GameEvent = {
      ...systemEvent,
      id: 'admin-1',
      source: 'ADMIN',
      hex: examples.hexes.cells[5],
      title: 'Festyn na rynku',
      description: 'Przyjdź na rynek',
      rewardPoints: 120,
      multiplier: 1,
    }
    const game: GameState = {
      me: null, zorki: [], revealed: [], events: [systemEvent, adminEvent], territory: [],
      currentHex: null, position: null, gpsStatus: 'pending',
      isPresent: () => false, refresh: async () => {},
    }

    render(<GameMap game={game} selectedHex={null} onSelectHex={vi.fn()} />)

    const [systemMarker, adminMarker] = screen.getAllByTestId('circle-marker')
    expect(systemMarker).toHaveTextContent('Wydarzenie ×3 · +60 pkt')
    expect(systemMarker.textContent?.match(/×3/g)).toHaveLength(1)
    expect(adminMarker).toHaveTextContent('Festyn na rynku · +120 pkt')
    expect(adminMarker).toHaveTextContent('Przyjdź na rynek')
    expect(adminMarker).not.toHaveTextContent('×')
  })

  it('shows the player at the GPS position with an accuracy circle and pans to it once', async () => {
    vi.mocked(api.getHexes).mockResolvedValue(examples.hexes)
    const position = { lat: 50.043, lng: 18.705, accuracy: 20, timestamp: 0 }
    const game: GameState = {
      me: null, zorki: [], revealed: [], events: [], territory: [],
      currentHex: null, position, gpsStatus: 'granted',
      isPresent: () => false, refresh: async () => {},
    }

    const { rerender } = render(<GameMap game={game} selectedHex={null} onSelectHex={vi.fn()} />)

    expect(screen.getByTestId('accuracy-circle')).toHaveAttribute('data-radius', '20')
    expect(screen.getByTestId('circle-marker')).toHaveAttribute('data-center', JSON.stringify([50.043, 18.705]))
    expect(mapMock.panTo).toHaveBeenCalledWith([50.043, 18.705])
    rerender(<GameMap game={{ ...game, position: { ...position, lat: 50.044 } }} selectedHex={null} onSelectHex={vi.fn()} />)
    expect(mapMock.panTo).toHaveBeenCalledTimes(1)
  })

  it('follows each position update only when the selected location source is simulation', () => {
    vi.mocked(api.getHexes).mockResolvedValue({ resolution: 9, cells: [] })
    const position = { lat: 50.043, lng: 18.705, accuracy: 5, timestamp: 0 }
    const game: GameState = {
      me: null, zorki: [], revealed: [], events: [], territory: [],
      currentHex: null, position, gpsStatus: 'granted',
      isPresent: () => false, refresh: async () => {},
    }
    const locationValue = (mode: LocationContextValue['mode']): LocationContextValue => ({
      demoEnabled: true,
      mode,
      setMode: vi.fn(),
      speedKmh: 5,
      setSpeedKmh: vi.fn(),
      status: 'granted',
      reading: position,
      gridError: false,
    })

    const gps = render(
      <LocationContext.Provider value={locationValue('gps')}>
        <GameMap game={game} selectedHex={null} onSelectHex={vi.fn()} />
      </LocationContext.Provider>,
    )
    gps.rerender(
      <LocationContext.Provider value={locationValue('gps')}>
        <GameMap
          game={{ ...game, position: { ...position, lat: position.lat + 0.001 } }}
          selectedHex={null}
          onSelectHex={vi.fn()}
        />
      </LocationContext.Provider>,
    )
    expect(mapMock.panTo).toHaveBeenCalledTimes(1)
    gps.unmount()

    mapMock.panTo.mockClear()
    const simulation = render(
      <LocationContext.Provider value={locationValue('simulation')}>
        <GameMap game={game} selectedHex={null} onSelectHex={vi.fn()} />
      </LocationContext.Provider>,
    )
    simulation.rerender(
      <LocationContext.Provider value={locationValue('simulation')}>
        <GameMap
          game={{ ...game, position: { ...position, lat: position.lat + 0.001 } }}
          selectedHex={null}
          onSelectHex={vi.fn()}
        />
      </LocationContext.Provider>,
    )
    expect(mapMock.panTo).toHaveBeenCalledTimes(2)
  })

  it('without a GPS reading there is no player marker', () => {
    vi.mocked(api.getHexes).mockResolvedValue({ resolution: 9, cells: [] })
    const game: GameState = {
      me: null, zorki: [], revealed: [], events: [], territory: [],
      currentHex: null, position: null, gpsStatus: 'pending',
      isPresent: () => false, refresh: async () => {},
    }
    render(<GameMap game={game} selectedHex={null} onSelectHex={vi.fn()} />)
    expect(screen.queryByTestId('accuracy-circle')).not.toBeInTheDocument()
  })

  it('limits panning and zooming out to the hex grid once cells load', async () => {
    vi.mocked(api.getHexes).mockResolvedValue(examples.hexes)
    const game: GameState = {
      me: null, zorki: [], revealed: [], events: [], territory: [],
      currentHex: null, position: null, gpsStatus: 'pending',
      isPresent: () => false, refresh: async () => {},
    }
    render(<GameMap game={game} selectedHex={null} onSelectHex={vi.fn()} />)

    await waitFor(() => expect(mapMock.setMaxBounds).toHaveBeenCalled())
    const [south, west, north, east] = hexesBoundsOf(examples.hexes.cells)
    const bounds = mapMock.setMaxBounds.mock.lastCall![0]
    expect(bounds.getSouth()).toBeLessThan(south)
    expect(bounds.getNorth()).toBeGreaterThan(north)
    expect(bounds.getWest()).toBeLessThan(west)
    expect(bounds.getEast()).toBeGreaterThan(east)
    expect(mapMock.setMinZoom).toHaveBeenCalledWith(13)
  })
  it('has a locate button that flies to the player, and burns a hex captured after the first render', () => {
    vi.mocked(api.getHexes).mockResolvedValue({ resolution: 9, cells: [] })
    const position = { lat: 50.043, lng: 18.705, accuracy: 5, timestamp: 0 }
    const [captured] = examples.territory
    const game: GameState = {
      me: null, zorki: [], revealed: [], events: [], territory: [],
      currentHex: null, position, gpsStatus: 'granted',
      isPresent: () => false, refresh: async () => {},
    }
    const { rerender } = render(<GameMap game={game} selectedHex={null} onSelectHex={vi.fn()} />)
    expect(screen.queryByTestId('marker')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Pokaż moją lokalizację' }))
    expect(mapMock.flyTo).toHaveBeenCalledWith([50.043, 18.705], 16, { duration: 0.8 })

    rerender(<GameMap game={{ ...game, territory: [captured] }} selectedHex={null} onSelectHex={vi.fn()} />)
    expect(screen.getByTestId('marker')).toBeInTheDocument()
  })
})

function hexesBoundsOf(cells: string[]): [number, number, number, number] {
  const points = cells.flatMap((hex) => hexToPolygon(hex))
  return [
    Math.min(...points.map((p) => p[0])),
    Math.min(...points.map((p) => p[1])),
    Math.max(...points.map((p) => p[0])),
    Math.max(...points.map((p) => p[1])),
  ]
}
