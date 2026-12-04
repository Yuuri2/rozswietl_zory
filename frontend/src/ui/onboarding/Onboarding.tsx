import { useState, type FormEvent } from 'react'
import t from '../../texts/pl'
import { messageFor } from '../errors'
import { RULES } from '../rules'

export interface OnboardingProps {
  /** Zakłada konto (POST /api/players) i zapisuje token. Rzuca ApiError (NICK_TAKEN, INVALID). */
  onRegister(nick: string): Promise<void>
}

export function Onboarding({ onRegister }: OnboardingProps) {
  const [nick, setNick] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const value = nick.trim()
    if (value.length < RULES.nickMin) return setError(t.onboarding.nickTooShort)
    if (value.length > RULES.nickMax) return setError(t.onboarding.nickTooLong)
    setError(null)
    setBusy(true)
    try {
      await onRegister(value)
    } catch (err) {
      setError(messageFor(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="onboarding">
      <h1>{t.onboarding.title}</h1>
      <p>{t.onboarding.intro}</p>

      <form onSubmit={submit} noValidate>
        <label htmlFor="nick">{t.onboarding.nickLabel}</label>
        <input
          id="nick"
          name="nick"
          autoComplete="nickname"
          value={nick}
          maxLength={RULES.nickMax + 4}
          placeholder={t.onboarding.nickPlaceholder}
          onChange={(e) => setNick(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby="nick-hint"
        />
        <small id="nick-hint">{t.onboarding.nickHint}</small>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <button type="submit" disabled={busy}>
          {busy ? t.onboarding.submitting : t.onboarding.submit}
        </button>
      </form>

      <section className="notice" aria-labelledby="screen-title">
        <h2 id="screen-title">{t.onboarding.screenTitle}</h2>
        <p>{t.onboarding.screenInfo}</p>
      </section>
      <p className="muted">{t.onboarding.accountInfo}</p>
    </main>
  )
}
