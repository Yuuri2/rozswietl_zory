import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { examples } from './contracts/examples'
import type { GameState } from './contracts/game'
import t from './texts/pl'

// C4: App składa moduły B (sesja, stan gry, mapa, akcje) z UI C.
const useGameMock = vi.hoisted(() => vi.fn())

vi.mock('./state/game', () => ({ useGame: useGameMock }))
vi.mock('./map/GameMap', () => ({ GameMap: () => <div data-testid="game-map" /> }))
vi.mock('./api', async (importOriginal) => {
  const original = await importOriginal<typeof import('./api')>()
  return {
    ...original,
    registerPlayer: vi.fn().mockResolvedValue({ player: { id: 'p1', nick: 'Zorzanin' }, token: 'tok-123' }),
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
  })
  afterEach(() => localStorage.clear())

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
})
