import { useCallback, useState, type FormEvent } from 'react'
import type { GameActions } from '../../contracts/game'
import { ApiError, type Guild } from '../../contracts/types'
import t from '../../texts/pl'
import { messageFor } from '../errors'
import { RULES } from '../rules'
import { useAsync } from '../useAsync'

export interface GuildViewProps {
  actions: GameActions
  /** Odświeża `me` (gildia w HUD i kolory terytorium) po zmianie członkostwa. */
  onChanged(): Promise<void>
}

/** Ekran Gildia (R15, R16): załóż / dołącz kodem / członkowie, kod, wyjście. */
export function GuildView({ actions, onChanged }: GuildViewProps) {
  const load = useCallback(() => actions.myGuild(), [actions])
  const { data: guild, setData, error: loadError, loading, reload } = useAsync<Guild | null>(load)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function run(action: () => Promise<Guild | null>) {
    setBusy(true)
    setError(null)
    try {
      setData(await action())
      await onChanged()
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) setError(t.guild.notFound)
      else if (err instanceof ApiError && err.code === 'LIMIT_REACHED') setError(t.guild.noColors)
      else setError(messageFor(err))
    } finally {
      setBusy(false)
    }
  }

  if (loading && guild === undefined) return <section className="page">{t.common.loading}</section>
  if (loadError)
    return (
      <section className="page">
        <p role="alert" className="error">{loadError}</p>
        <button type="button" onClick={() => void reload()}>{t.common.retry}</button>
      </section>
    )

  return (
    <section className="page">
      <h1>{t.guild.title}</h1>
      {guild ? (
        <GuildDetails guild={guild} busy={busy} onLeave={() => run(async () => (await actions.leaveGuild(), null))} />
      ) : (
        <NoGuild busy={busy} onCreate={(name) => run(() => actions.createGuild(name))} onJoin={(code) => run(() => actions.joinGuild(code))} setError={setError} />
      )}
      {error && <p role="alert" className="error">{error}</p>}
    </section>
  )
}

function GuildDetails({ guild, busy, onLeave }: { guild: Guild; busy: boolean; onLeave(): void }) {
  const [confirming, setConfirming] = useState(false)
  return (
    <>
      <h2>
        <span className="swatch" style={{ background: guild.color }} aria-hidden="true" /> {guild.name}
      </h2>
      <p>
        {t.guild.code}: <strong className="code" data-testid="guild-code">{guild.code}</strong>
      </p>
      <p>{t.guild.hexCount(guild.hexCount)}</p>
      <h3>{t.guild.members(guild.members.length, RULES.guildMaxMembers)}</h3>
      <ul className="list">
        {guild.members.map((m) => (
          <li key={m.nick}>
            <span>{m.nick}</span>
            <span className="muted">{t.guild.memberHexes(m.hexCount)}</span>
          </li>
        ))}
      </ul>
      {confirming ? (
        <div className="confirm">
          <p>{t.guild.leaveConfirm}</p>
          <button type="button" className="danger" disabled={busy} onClick={onLeave}>{t.common.confirm}</button>
          <button type="button" className="secondary" onClick={() => setConfirming(false)}>{t.common.cancel}</button>
        </div>
      ) : (
        <button type="button" className="secondary" onClick={() => setConfirming(true)}>{t.guild.leave}</button>
      )}
    </>
  )
}

function NoGuild({
  busy,
  onCreate,
  onJoin,
  setError,
}: {
  busy: boolean
  onCreate(name: string): void
  onJoin(code: string): void
  setError(e: string | null): void
}) {
  const [name, setName] = useState('')
  const [code, setCode] = useState('')

  function create(e: FormEvent) {
    e.preventDefault()
    const v = name.trim()
    if (v.length < RULES.guildNameMin) return setError(t.guild.nameTooShort)
    if (v.length > RULES.guildNameMax) return setError(t.guild.nameTooLong)
    onCreate(v)
  }

  function join(e: FormEvent) {
    e.preventDefault()
    const v = code.trim().toUpperCase()
    if (v.length !== RULES.guildCodeLength) return setError(t.guild.codeInvalid)
    onJoin(v)
  }

  return (
    <>
      <p className="muted">{t.guild.none}</p>
      <form className="actions" onSubmit={create} noValidate>
        <h2>{t.guild.createTitle}</h2>
        <label htmlFor="guild-name">{t.guild.nameLabel}</label>
        <input id="guild-name" value={name} placeholder={t.guild.namePlaceholder} onChange={(e) => setName(e.target.value)} />
        <button type="submit" disabled={busy}>{t.guild.create}</button>
      </form>
      <form className="actions" onSubmit={join} noValidate>
        <h2>{t.guild.joinTitle}</h2>
        <label htmlFor="guild-code">{t.guild.codeLabel}</label>
        <input
          id="guild-code"
          value={code}
          autoCapitalize="characters"
          placeholder={t.guild.codePlaceholder}
          onChange={(e) => setCode(e.target.value)}
        />
        <button type="submit" disabled={busy}>{t.guild.join}</button>
      </form>
    </>
  )
}
