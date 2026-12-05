import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { GameState, Session } from '../../contracts/game'
import { me } from '../../test/fixtures'
import t from '../../texts/pl'
import { GameMapStub, actionsStub } from '../stubs'
import { GameShell } from './GameShell'

const game: GameState = {
  me: me(),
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

describe('GameShell', () => {
  it('brak tokenu → onboarding', () => {
    const session: Session = { hasToken: false, register: vi.fn() }
    render(<GameShell session={session} game={game} actions={actionsStub} Map={GameMapStub} />)
    expect(screen.getByLabelText(t.onboarding.nickLabel)).toBeInTheDocument()
  })

  it('nawigacja między widokami', async () => {
    const session: Session = { hasToken: true, register: vi.fn() }
    render(<GameShell session={session} game={game} actions={actionsStub} Map={GameMapStub} />)
    expect(screen.getByTestId('map')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: t.nav.ranking }))
    expect(screen.queryByTestId('map')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: t.nav.ranking })).toHaveAttribute('aria-current', 'page')
    await userEvent.click(screen.getByRole('button', { name: t.nav.map }))
    expect(screen.getByTestId('map')).toBeInTheDocument()
  })
})
