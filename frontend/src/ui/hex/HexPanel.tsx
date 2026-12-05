import { useState, type ReactNode } from 'react'
import type { GameActions, GameState } from '../../contracts/game'
import type { HexId, HexPath, Me, OwnedHex, TerritoryHex, Zorek } from '../../contracts/types'
import t from '../../texts/pl'
import { messageFor } from '../errors'
import { RULES, upgradeCost } from '../rules'
import { timeLeft, useNow } from '../time'

export interface HexPanelProps {
  hex: HexId
  game: GameState
  actions: GameActions
  onClose(): void
}

type Feedback = { kind: 'ok' | 'error'; text: string } | null

/** Panel bieżącego lub wybranego heksa (R8, R10–R14, R17). */
export function HexPanel({ hex, game, actions, onClose }: HexPanelProps) {
  const now = useNow()
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<Feedback>(null)

  const me = game.me
  const present = game.isPresent(hex)
  const zorki = game.zorki.filter((z) => z.hex === hex)
  const owned = me?.hexes.find((h) => h.hex === hex) ?? null
  const territory = game.territory.find((h) => h.hex === hex) ?? null

  async function run(action: () => Promise<string | null>) {
    setBusy(true)
    setFeedback(null)
    try {
      const ok = await action()
      if (ok) setFeedback({ kind: 'ok', text: ok })
      await game.refresh()
    } catch (err) {
      setFeedback({ kind: 'error', text: messageFor(err) })
    } finally {
      setBusy(false)
    }
  }

  // Heks Żorka da się przejąć jak każdy inny; odbiór Żorka jest niezależny od właściciela (R8, R10).
  let body: ReactNode
  if (!me) body = <p>{t.common.loading}</p>
  else {
    let hexSection: ReactNode
    if (owned) hexSection = <OwnSection owned={owned} me={me} busy={busy} run={run} actions={actions} />
    else if (territory)
      hexSection = (
        <ForeignSection territory={territory} me={me} present={present} now={now} busy={busy} run={run} actions={actions} />
      )
    else hexSection = <FreeSection hex={hex} me={me} present={present} busy={busy} run={run} actions={actions} />
    body = (
      <>
        {zorki.length > 0 && (
          <ZorekSection zorki={zorki} me={me} present={present} now={now} busy={busy} run={run} actions={actions} />
        )}
        {hexSection}
      </>
    )
  }

  return (
    <aside className="hex-panel" aria-label={t.hex.title}>
      <header className="hex-panel-head">
        <h2>{t.hex.title}</h2>
        {game.currentHex === hex && <span className="tag">{t.hex.current}</span>}
        <button type="button" className="secondary" onClick={onClose}>
          {t.hex.close}
        </button>
      </header>
      {body}
      {feedback && (
        <p role={feedback.kind === 'error' ? 'alert' : 'status'} className={feedback.kind}>
          {feedback.text}
        </p>
      )}
    </aside>
  )
}

type Run = (action: () => Promise<string | null>) => Promise<void>

interface SectionBase {
  me: Me
  busy: boolean
  run: Run
  actions: GameActions
}

function PresenceHint({ present }: { present: boolean }) {
  return present ? null : <p className="muted">{t.hex.mustBePresent}</p>
}

function FreeSection({ hex, me, present, busy, run, actions }: SectionBase & { hex: HexId; present: boolean }) {
  const limit = me.hexes.length >= RULES.maxHexes
  return (
    <section>
      <h3>{t.hex.free}</h3>
      <p className="muted">{t.hex.claimHint}</p>
      <button type="button" disabled={busy || !present || limit} onClick={() => run(async () => (await actions.claim(hex), null))}>
        {t.hex.claim}
      </button>
      <PresenceHint present={present} />
      {limit && <p className="muted">{t.hex.limitInfo(RULES.maxHexes)}</p>}
    </section>
  )
}

function OwnSection({ owned, me, busy, run, actions }: SectionBase & { owned: OwnedHex }) {
  const [confirming, setConfirming] = useState(false)
  const nextLevel = owned.level + 1
  const maxed = owned.level >= RULES.maxLevel
  const cost = upgradeCost(nextLevel)
  const affordable = me.balance >= cost
  const upgrade = (path: HexPath) => run(async () => (await actions.upgrade(owned.hex, path), null))
  const pathName = owned.path === 'INCOME' ? t.hex.pathIncome : owned.path === 'DEFENSE' ? t.hex.pathDefense : t.hex.pathNone

  return (
    <section>
      <h3>{t.hex.yours}</h3>
      <ul className="stats">
        <li>{t.hex.level(owned.level)}</li>
        <li>
          {t.hex.path}: {pathName}
        </li>
        <li>{t.hex.income(owned.incomePerHour)}</li>
        <li>{t.hex.defense(owned.defense)}</li>
        {owned.damage > 0 && <li>{t.hex.damage(owned.damage)}</li>}
      </ul>

      {maxed ? (
        <p className="muted">{t.hex.maxLevel}</p>
      ) : (
        <div className="actions">
          <p data-testid="next-cost">{t.hex.nextCost(cost)}</p>
          {owned.path === null && <p className="muted">{t.hex.choosePathInfo}</p>}
          {owned.path !== 'DEFENSE' && (
            <button type="button" disabled={busy || !affordable} onClick={() => upgrade('INCOME')}>
              {t.hex.chooseIncome}
            </button>
          )}
          {owned.path !== 'INCOME' && (
            <button type="button" disabled={busy || !affordable} onClick={() => upgrade('DEFENSE')}>
              {t.hex.chooseDefense}
            </button>
          )}
          {!affordable && <p className="muted">{t.errors.NOT_ENOUGH_POINTS}</p>}
        </div>
      )}

      {confirming ? (
        <div className="confirm">
          <p>{t.hex.abandonConfirm}</p>
          <button
            type="button"
            className="danger"
            disabled={busy}
            onClick={() => run(async () => (await actions.abandon(owned.hex), null))}
          >
            {t.common.confirm}
          </button>
          <button type="button" className="secondary" onClick={() => setConfirming(false)}>
            {t.common.cancel}
          </button>
        </div>
      ) : (
        <button type="button" className="secondary" disabled={busy} onClick={() => setConfirming(true)}>
          {t.hex.abandon}
        </button>
      )}
    </section>
  )
}

function ForeignSection({
  territory,
  me,
  present,
  now,
  busy,
  run,
  actions,
}: SectionBase & { territory: TerritoryHex; present: boolean; now: number }) {
  const [points, setPoints] = useState('')
  const sameGuild = territory.guild !== null && me.guild !== null && territory.guild.id === me.guild.id
  const shieldLeft = timeLeft(territory.shieldUntil, now)
  const limit = me.hexes.length >= RULES.maxHexes
  const p = Number(points)
  const validPoints = Number.isInteger(p) && p >= 1
  const tooMuch = validPoints && p > me.balance
  const canAttack = present && !sameGuild && !shieldLeft && !limit && validPoints && !tooMuch && !busy

  const owner = territory.ownerNick ? t.hex.ownerNick(territory.ownerNick) : territory.guild?.name ?? t.hex.loneOwner

  return (
    <section>
      <h3>
        {territory.guild && <span className="swatch" style={{ background: territory.guild.color }} aria-hidden="true" />}{' '}
        {owner}
      </h3>
      {territory.ownerNick && territory.guild && <p className="muted">{territory.guild.name}</p>}
      <ul className="stats">
        <li>{t.hex.level(territory.level)}</li>
        <li>
          {t.hex.path}:{' '}
          {territory.path === 'INCOME' ? t.hex.pathIncome : territory.path === 'DEFENSE' ? t.hex.pathDefense : t.hex.pathNone}
        </li>
        <li>{t.hex.defense(territory.defense)}</li>
        <li>{t.hex.damage(territory.damage)}</li>
        {shieldLeft && <li>{t.hex.shield(shieldLeft)}</li>}
      </ul>

      {sameGuild ? (
        <p className="muted">{t.hex.attackSameGuild}</p>
      ) : (
        <form
          className="actions"
          onSubmit={(e) => {
            e.preventDefault()
            if (!canAttack) return
            void run(async () => {
              const r = await actions.attack(territory.hex, p)
              setPoints('')
              return r.captured ? t.hex.attackCaptured : t.hex.attackFailed(r.damage, r.defense)
            })
          }}
        >
          <label htmlFor="attack-points">{t.hex.attackPoints}</label>
          <input
            id="attack-points"
            type="number"
            inputMode="numeric"
            min={1}
            max={Math.floor(me.balance)}
            value={points}
            onChange={(e) => setPoints(e.target.value)}
          />
          <button type="submit" disabled={!canAttack}>
            {t.hex.attack}
          </button>
          {tooMuch && <p className="muted">{t.hex.attackTooMuch}</p>}
          {shieldLeft && <p className="muted">{t.hex.attackShielded}</p>}
          {limit && <p className="muted">{t.hex.limitInfo(RULES.maxHexes)}</p>}
          <PresenceHint present={present} />
        </form>
      )}
    </section>
  )
}

function ZorekSection({
  zorki,
  me,
  present,
  now,
  busy,
  run,
  actions,
}: SectionBase & { zorki: Zorek[]; present: boolean; now: number }) {
  return (
    <section>
      <h3>{t.hex.zorekHex}</h3>
      <ul className="zorki">
        {zorki.map((z) => {
          const left = timeLeft(me.cooldowns[z.id], now)
          return (
            <li key={z.id}>
              <strong>{z.name}</strong>
              <button
                type="button"
                disabled={busy || !present || left !== null}
                onClick={() => run(async () => t.hex.collected((await actions.collect(z.id)).points))}
              >
                {t.hex.collect}
              </button>
              {left && <span className="muted">{t.hex.collectAvailableIn(left)}</span>}
            </li>
          )
        })}
      </ul>
      <PresenceHint present={present} />
    </section>
  )
}
