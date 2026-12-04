import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { Ranking } from '../../contracts/types'
import t from '../../texts/pl'
import { actionsStub } from '../stubs'
import { RankingView } from './RankingView'

const ranking: Ranking = {
  players: [
    { nick: 'Ala', total: 900, guildName: 'Żarki' },
    { nick: 'Bob', total: 300, guildName: null },
  ],
  guilds: [
    { name: 'Żarki', color: '#e4572e', hexCount: 7, total: 900 },
    { name: 'Świetliki', color: '#2e86e4', hexCount: 5, total: 1200 },
  ],
}

describe('RankingView (R18)', () => {
  it('gildie w kolejności z serwera: 7 heksów przed 5', async () => {
    render(<RankingView actions={{ ...actionsStub, ranking: vi.fn().mockResolvedValue(ranking) }} />)
    const table = await screen.findByRole('table', { name: t.ranking.guilds })
    const rows = within(table).getAllByRole('row').slice(1)
    expect(rows[0]).toHaveTextContent('Żarki')
    expect(rows[0]).toHaveTextContent('7')
    expect(rows[1]).toHaveTextContent('Świetliki')
  })

  it('gracze z sumą i gildią; bez gildii → „—”; wyróżniony bieżący gracz', async () => {
    render(<RankingView actions={{ ...actionsStub, ranking: vi.fn().mockResolvedValue(ranking) }} myNick="Bob" />)
    const table = await screen.findByRole('table', { name: t.ranking.players })
    const rows = within(table).getAllByRole('row').slice(1)
    expect(rows[0]).toHaveTextContent('Ala')
    expect(rows[0]).toHaveTextContent('900')
    expect(rows[1]).toHaveTextContent(t.ranking.noGuild)
    expect(rows[1]).toHaveClass('me')
  })

  it('błąd sieci → komunikat i „Spróbuj ponownie”', async () => {
    render(<RankingView actions={{ ...actionsStub, ranking: vi.fn().mockRejectedValue(new TypeError('fetch')) }} />)
    expect(await screen.findByRole('alert')).toHaveTextContent(t.errors.NETWORK)
    expect(screen.getByRole('button', { name: t.common.retry })).toBeInTheDocument()
  })
})
