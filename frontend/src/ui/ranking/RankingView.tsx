import { useCallback } from 'react'
import type { GameActions } from '../../contracts/game'
import t from '../../texts/pl'
import { useAsync } from '../useAsync'

export interface RankingViewProps {
  actions: GameActions
  /** Nick bieżącego gracza — wyróżniony wiersz. */
  myNick?: string
}

/** Ranking (R18): top 20 graczy wg sumy, top 10 gildii wg heksów (kolejność z serwera). */
export function RankingView({ actions, myNick }: RankingViewProps) {
  const load = useCallback(() => actions.ranking(), [actions])
  const { data, error, loading, reload } = useAsync(load)

  if (loading && !data) return <section className="page">{t.common.loading}</section>
  if (error || !data)
    return (
      <section className="page">
        <p role="alert" className="error">{error}</p>
        <button type="button" onClick={() => void reload()}>{t.common.retry}</button>
      </section>
    )

  return (
    <section className="page">
      <h1>{t.ranking.title}</h1>

      <h2>{t.ranking.guilds}</h2>
      <table className="ranking" aria-label={t.ranking.guilds}>
        <thead>
          <tr><th>#</th><th>{t.ranking.guilds}</th><th>{t.ranking.hexes}</th><th>{t.ranking.total}</th></tr>
        </thead>
        <tbody>
          {data.guilds.map((g, i) => (
            <tr key={g.name}>
              <td>{i + 1}</td>
              <td><span className="swatch" style={{ background: g.color }} aria-hidden="true" /> {g.name}</td>
              <td>{g.hexCount}</td>
              <td>{Math.floor(g.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>{t.ranking.players}</h2>
      {data.players.length === 0 ? (
        <p className="muted">{t.ranking.empty}</p>
      ) : (
        <table className="ranking" aria-label={t.ranking.players}>
          <thead>
            <tr><th>#</th><th>{t.ranking.players}</th><th>{t.guild.title}</th><th>{t.ranking.total}</th></tr>
          </thead>
          <tbody>
            {data.players.map((p, i) => (
              <tr key={p.nick} className={p.nick === myNick ? 'me' : undefined}>
                <td>{i + 1}</td>
                <td>{p.nick}</td>
                <td>{p.guildName ?? t.ranking.noGuild}</td>
                <td>{Math.floor(p.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}
