import type { Me } from '../../contracts/types'
import t from '../../texts/pl'
import { RULES } from '../rules'

export interface HudProps {
  me: Me
}

/** Pasek u góry: saldo, suma, heksy X / 5, gildia (R9, R10, R15). */
export function Hud({ me }: HudProps) {
  return (
    <header className="hud" aria-label={me.nick}>
      <span className="hud-nick">{me.nick}</span>
      <span className="hud-stat">
        {t.hud.balance}: <strong data-testid="hud-balance">{t.hud.points(Math.floor(me.balance))}</strong>
      </span>
      <span className="hud-stat">
        {t.hud.total}: <strong data-testid="hud-total">{t.hud.points(Math.floor(me.total))}</strong>
      </span>
      <span className="hud-stat">{t.hud.hexes(me.hexes.length, RULES.maxHexes)}</span>
      <span className="hud-guild">
        {me.guild ? (
          <>
            <span className="swatch" style={{ background: me.guild.color }} aria-hidden="true" />
            {me.guild.name}
          </>
        ) : (
          t.hud.noGuild
        )}
      </span>
    </header>
  )
}
