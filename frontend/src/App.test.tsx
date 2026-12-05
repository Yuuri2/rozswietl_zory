import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { examples } from './contracts/examples'
import type { GameState } from './contracts/game'
import { api } from './api'
import t from './texts/pl'

// C4: App składa moduły B (sesja, stan gry, mapa, akcje) z UI C.
const useGameMock = vi.hoisted(() => vi.fn())
const getHexesMock = vi.hoisted(() => vi.fn())

vi.mock('./state/game', () => ({ useGame: useGameMock }))
vi.mock('./map/GameMap', () => ({ GameMap: () => <div data-testid="game-map" /> }))
vi.mock('./api', async (importOriginal) => {
  const original = await importOriginal<typeof import('./api')>()
  return {
    ...original,
    registerPlayer: vi.fn().mockResolvedValue({ player: { id: 'p1', nick: 'Zorzanin' }, token: 'tok-123' }),
    api: { ...original.api, getHexes: getHexesMock },
  }
})

const game: GameState = {
  me: examples.me,
  zorki: [],
  revealed: [],
  events: [],
  territory: [],
  currentHex: null,
  position: null,
  gpsStatus: 'granted',
  isPresent: () => false,
  refresh: async () => {},
}

describe('App (integracja C4)', () => {
  beforeEach(() => {
    localStorage.clear()
    useGameMock.mockReset()
    useGameMock.mockReturnValue(game)
    getHexesMock.mockReset()
    getHexesMock.mockResolvedValue(examples.hexes)
    vi.stubEnv('VITE_DEMO_LOCATION', '0')
  })
  afterEach(() => {
    localStorage.clear()
    vi.unstubAllEnvs()
    Reflect.deleteProperty(navigator, 'geolocation')
    Reflect.deleteProperty(navigator, 'wakeLock')
  })

  it('bez tokenu → ekran nicku, stan gry (GPS) nie startuje', () => {
    render(<App />)
    expect(screen.getByLabelText(t.onboarding.nickLabel)).toBeInTheDocument()
    expect(useGameMock).not.toHaveBeenCalled()
  })

  it('z tokenem → HUD z nickiem i prawdziwa mapa B', () => {
    localStorage.setItem('playerToken', 'tok-abc')
    render(<App />)
    expect(useGameMock).toHaveBeenCalled()
    expect(screen.getByText(examples.me.nick)).toBeInTheDocument()
    expect(screen.getByTestId('game-map')).toBeInTheDocument()
  })

  it('rejestracja zapisuje token i przechodzi do gry', async () => {
    render(<App />)
    await userEvent.type(screen.getByLabelText(t.onboarding.nickLabel), 'Zorzanin')
    await userEvent.keyboard('{Enter}')
    expect(await screen.findByTestId('game-map')).toBeInTheDocument()
    expect(localStorage.getItem('playerToken')).toBe('tok-123')
    expect(useGameMock).toHaveBeenCalled()
  })

  it('pokazuje sterowanie i używa symulacji bez pytania GPS przy VITE_DEMO_LOCATION=1', () => {
    localStorage.setItem('playerToken', 'tok-abc')
    vi.stubEnv('VITE_DEMO_LOCATION', '1')
    const geolocation = { watchPosition: vi.fn(), clearWatch: vi.fn() }
    const wakeLockRequest = vi.fn()
    Object.defineProperty(navigator, 'geolocation', { configurable: true, value: geolocation })
    Object.defineProperty(navigator, 'wakeLock', {
      configurable: true,
      value: { request: wakeLockRequest },
    })

    render(<App />)

    expect(screen.getByLabelText(t.demoLocation.panelLabel)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: t.demoLocation.simulation })).toHaveAttribute('aria-pressed', 'true')
    expect(geolocation.watchPosition).not.toHaveBeenCalled()
    expect(wakeLockRequest).not.toHaveBeenCalled()
    expect(api.getHexes).toHaveBeenCalledOnce()
  })

  it('keeps the demo panel hidden and starts normal GPS when the flag is not exactly 1', () => {
    localStorage.setItem('playerToken', 'tok-abc')
    vi.stubEnv('VITE_DEMO_LOCATION', 'true')
    const geolocation = { watchPosition: vi.fn(() => 32), clearWatch: vi.fn() }
    Object.defineProperty(navigator, 'geolocation', { configurable: true, value: geolocation })

    const { unmount } = render(<App />)

    expect(screen.queryByLabelText(t.demoLocation.panelLabel)).not.toBeInTheDocument()
    expect(geolocation.watchPosition).toHaveBeenCalledOnce()
    expect(geolocation.watchPosition).toHaveBeenCalledWith(
      expect.any(Function),
      expect.any(Function),
      expect.objectContaining({ enableHighAccuracy: true }),
    )
    unmount()
    expect(geolocation.clearWatch).toHaveBeenCalledWith(32)
  })
})
