import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { GameActions, GameState } from '../../contracts/game'
import { ApiError, type Me, type TerritoryHex, type Zorek } from '../../contracts/types'
import { me as meFixture, ownedHex } from '../../test/fixtures'
import t from '../../texts/pl'
import { actionsStub } from '../stubs'
import { HexPanel } from './HexPanel'

const HEX = '891e2a0a0a3ffff'
const GUILD_A = { id: 'ga', name: 'Żarki', color: '#e4572e' }
const GUILD_B = { id: 'gb', name: 'Świetliki', color: '#2e86e4' }

function game(over: Partial<GameState> & { me?: Me; present?: boolean } = {}): GameState {
  const { present = false, ...rest } = over
  return {
    me: meFixture(),
    zorki: [],
    revealed: [],
    events: [],
    territory: [],
    currentHex: HEX,
    position: null,
    gpsStatus: 'granted',
    isPresent: (h) => present && h === HEX,
    refresh: vi.fn().mockResolvedValue(undefined),
    ...rest,
  }
}

function foreign(over: Partial<TerritoryHex> = {}): TerritoryHex {
  return {
    hex: HEX,
    guild: GUILD_B,
    ownerNick: null,
    path: null,
    level: 0,
    defense: 50,
    damage: 0,
    shieldUntil: null,
    ...over,
  }
}

const zorek: Zorek = {
  id: 'z1',
  nr: 1,
  name: 'Żorek Strażak',
  lat: 50.04,
  lng: 18.7,
  hex: HEX,
  description: '',
  funFact: '',
  photo: null,
}

function renderPanel(g: GameState, actions: Partial<GameActions> = {}) {
  return render(<HexPanel hex={HEX} game={g} actions={{ ...actionsStub, ...actions }} onClose={vi.fn()} />)
}

afterEach(() => vi.useRealTimers())

describe('HexPanel — wolny heks (R10)', () => {
  it('brak obecności → „Przejmij” wyłączony z tekstem „Musisz być w tym heksie”', () => {
    renderPanel(game({ present: false }))
    expect(screen.getByRole('button', { name: t.hex.claim })).toBeDisabled()
    expect(screen.getByText('Musisz być w tym heksie')).toBeInTheDocument()
  })

  it('obecność → „Przejmij” aktywny, klik woła claim i odświeża stan', async () => {
    const claim = vi.fn().mockResolvedValue(ownedHex())
    const g = game({ present: true })
    renderPanel(g, { claim })
    await userEvent.click(screen.getByRole('button', { name: t.hex.claim }))
    expect(claim).toHaveBeenCalledWith(HEX)
    expect(g.refresh).toHaveBeenCalled()
  })

  it('5 heksów → „Przejmij” wyłączony', () => {
    const hexes = ['a', 'b', 'c', 'd', 'e'].map((h) => ownedHex({ hex: h }))
    renderPanel(game({ present: true, me: meFixture({ hexes }) }))
    expect(screen.getByRole('button', { name: t.hex.claim })).toBeDisabled()
  })

  it('błąd API → tekst z pl.ts', async () => {
    const claim = vi.fn().mockRejectedValue(new ApiError('NOT_FREE', 409))
    renderPanel(game({ present: true }), { claim })
    await userEvent.click(screen.getByRole('button', { name: t.hex.claim }))
    expect(await screen.findByRole('alert')).toHaveTextContent(t.errors.NOT_FREE)
  })
})

describe('HexPanel — własny heks (R12, R14)', () => {
  it('ścieżka DEFENSE → brak przycisku Przychodu', () => {
    const owned = ownedHex({ hex: HEX, path: 'DEFENSE', level: 1, defense: 150 })
    renderPanel(game({ me: meFixture({ hexes: [owned], balance: 1000 }) }))
    expect(screen.queryByRole('button', { name: t.hex.chooseIncome })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: t.hex.chooseDefense })).toBeEnabled()
  })

  it('bez ścieżki → wybór obu ścieżek', () => {
    const owned = ownedHex({ hex: HEX })
    renderPanel(game({ me: meFixture({ hexes: [owned], balance: 1000 }) }))
    expect(screen.getByRole('button', { name: t.hex.chooseIncome })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: t.hex.chooseDefense })).toBeInTheDocument()
  })

  it('koszt następnego poziomu 2 = 200', () => {
    const owned = ownedHex({ hex: HEX, path: 'INCOME', level: 1 })
    renderPanel(game({ me: meFixture({ hexes: [owned], balance: 1000 }) }))
    expect(screen.getByTestId('next-cost')).toHaveTextContent('Koszt: 200 pkt')
  })

  it('ulepszenie nie wymaga obecności; klik woła upgrade ze ścieżką', async () => {
    const upgrade = vi.fn().mockResolvedValue({ hex: ownedHex(), balance: 950 })
    const owned = ownedHex({ hex: HEX })
    renderPanel(game({ present: false, me: meFixture({ hexes: [owned], balance: 1000 }) }), { upgrade })
    await userEvent.click(screen.getByRole('button', { name: t.hex.chooseDefense }))
    expect(upgrade).toHaveBeenCalledWith(HEX, 'DEFENSE')
  })

  it('saldo < koszt → przyciski ulepszeń wyłączone', () => {
    const owned = ownedHex({ hex: HEX, path: 'INCOME', level: 1 })
    renderPanel(game({ me: meFixture({ hexes: [owned], balance: 199 }) }))
    expect(screen.getByRole('button', { name: t.hex.chooseIncome })).toBeDisabled()
  })

  it('poziom 5 → brak ulepszeń', () => {
    const owned = ownedHex({ hex: HEX, path: 'INCOME', level: 5 })
    renderPanel(game({ me: meFixture({ hexes: [owned], balance: 5000 }) }))
    expect(screen.getByText(t.hex.maxLevel)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: t.hex.chooseIncome })).not.toBeInTheDocument()
  })

  it('porzucenie wymaga potwierdzenia', async () => {
    const abandon = vi.fn().mockResolvedValue(undefined)
    const owned = ownedHex({ hex: HEX })
    renderPanel(game({ me: meFixture({ hexes: [owned] }) }), { abandon })
    await userEvent.click(screen.getByRole('button', { name: t.hex.abandon }))
    expect(abandon).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: t.common.confirm }))
    expect(abandon).toHaveBeenCalledWith(HEX)
  })
})

describe('HexPanel — cudzy heks (R13, R17)', () => {
  it('atak większy niż saldo → przycisk wyłączony', async () => {
    renderPanel(game({ present: true, me: meFixture({ balance: 100 }), territory: [foreign()] }))
    await userEvent.type(screen.getByLabelText(t.hex.attackPoints), '101')
    expect(screen.getByRole('button', { name: t.hex.attack })).toBeDisabled()
  })

  it('atak w granicach salda przy obecności → woła attack i pokazuje wynik', async () => {
    const attack = vi.fn().mockResolvedValue({ captured: false, damage: 50, defense: 50, balance: 50 })
    renderPanel(game({ present: true, me: meFixture({ balance: 100 }), territory: [foreign()] }), { attack })
    await userEvent.type(screen.getByLabelText(t.hex.attackPoints), '50')
    await userEvent.click(screen.getByRole('button', { name: t.hex.attack }))
    expect(attack).toHaveBeenCalledWith(HEX, 50)
    expect(await screen.findByRole('status')).toHaveTextContent(t.hex.attackFailed(50, 50))
  })

  it('brak obecności → atak wyłączony', async () => {
    renderPanel(game({ present: false, me: meFixture({ balance: 100 }), territory: [foreign()] }))
    await userEvent.type(screen.getByLabelText(t.hex.attackPoints), '10')
    expect(screen.getByRole('button', { name: t.hex.attack })).toBeDisabled()
    expect(screen.getByText('Musisz być w tym heksie')).toBeInTheDocument()
  })

  it('tarcza → atak wyłączony, widoczny czas tarczy', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-04T12:00:00Z'))
    renderPanel(
      game({ present: true, me: meFixture({ balance: 100 }), territory: [foreign({ shieldUntil: '2026-12-04T12:30:00Z' })] }),
    )
    expect(screen.getByText(t.hex.shield('30 min'))).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText(t.hex.attackPoints), '10')
    expect(screen.getByRole('button', { name: t.hex.attack })).toBeDisabled()
  })

  it('heks własnej gildii → brak ataku, widoczny nick właściciela', () => {
    renderPanel(
      game({
        present: true,
        me: meFixture({ guild: GUILD_A }),
        territory: [foreign({ guild: GUILD_A, ownerNick: 'Ola' })],
      }),
    )
    expect(screen.getByText(t.hex.ownerNick('Ola'))).toBeInTheDocument()
    expect(screen.getByText(t.hex.attackSameGuild)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: t.hex.attack })).not.toBeInTheDocument()
  })

  it('obca gildia → nazwa gildii zamiast nicku; bez gildii → „Samotny gracz”', () => {
    const { unmount } = renderPanel(game({ territory: [foreign()] }))
    expect(screen.getByRole('heading', { name: GUILD_B.name })).toBeInTheDocument()
    unmount()
    renderPanel(game({ territory: [foreign({ guild: null })] }))
    expect(screen.getByRole('heading', { name: t.hex.loneOwner })).toBeInTheDocument()
  })

  it('pokazuje obronę i uszkodzenia', () => {
    renderPanel(game({ territory: [foreign({ defense: 350, damage: 40, path: 'DEFENSE', level: 3 })] }))
    expect(screen.getByText(t.hex.defense(350))).toBeInTheDocument()
    expect(screen.getByText(t.hex.damage(40))).toBeInTheDocument()
  })
})

describe('HexPanel — heks Żorka (R8)', () => {
  it('cooldown Żorka → „Dostępne za 1 h 20 min”', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-04T12:00:00Z'))
    renderPanel(
      game({ present: true, zorki: [zorek], me: meFixture({ cooldowns: { z1: '2026-12-04T13:20:00Z' } }) }),
    )
    expect(screen.getByText('Dostępne za 1 h 20 min')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: t.hex.collect })).toBeDisabled()
  })

  it('bez cooldownu i z obecnością → „Odbierz” woła collect i pokazuje punkty', async () => {
    const collect = vi.fn().mockResolvedValue({ points: 50, balance: 170, firstTime: true, nextAt: '2026-12-04T16:00:00Z' })
    renderPanel(game({ present: true, zorki: [zorek] }), { collect })
    await userEvent.click(screen.getByRole('button', { name: t.hex.collect }))
    expect(collect).toHaveBeenCalledWith('z1')
    expect(await screen.findByRole('status')).toHaveTextContent('+50 pkt')
  })

  it('brak obecności → „Odbierz” wyłączony', () => {
    renderPanel(game({ present: false, zorki: [zorek] }))
    expect(screen.getByRole('button', { name: t.hex.collect })).toBeDisabled()
  })

  it('wolny heks Żorka ma „Odbierz” i „Przejmij”', async () => {
    const claim = vi.fn().mockResolvedValue({})
    renderPanel(game({ present: true, zorki: [zorek] }), { claim })
    expect(screen.getByRole('button', { name: t.hex.collect })).toBeEnabled()
    await userEvent.click(screen.getByRole('button', { name: t.hex.claim }))
    expect(claim).toHaveBeenCalledWith(zorek.hex)
  })

  it('odliczanie się aktualizuje', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-04T12:00:00Z'))
    renderPanel(game({ present: true, zorki: [zorek], me: meFixture({ cooldowns: { z1: '2026-12-04T12:02:00Z' } }) }))
    expect(screen.getByText('Dostępne za 2 min')).toBeInTheDocument()
    act(() => vi.advanceTimersByTime(60_000))
    expect(screen.getByText('Dostępne za 1 min')).toBeInTheDocument()
    act(() => vi.advanceTimersByTime(60_000))
    expect(screen.getByRole('button', { name: t.hex.collect })).toBeEnabled()
  })
})
