import { useEffect, useState } from 'react'
import t from '../texts/pl'

/** Bieżący czas (ms), odświeżany co `intervalMs`. Testy: vi.useFakeTimers + vi.setSystemTime. */
export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs)
    return () => clearInterval(id)
  }, [intervalMs])
  return now
}

/** Czas do `until` jako „1 h 20 min” (minuty w górę); null, gdy `until` minęło albo brak. */
export function timeLeft(until: string | null | undefined, now: number): string | null {
  if (!until) return null
  const ms = Date.parse(until) - now
  if (!(ms > 0)) return null
  const minutes = Math.ceil(ms / 60_000)
  return t.time.hoursMinutes(Math.floor(minutes / 60), minutes % 60)
}
