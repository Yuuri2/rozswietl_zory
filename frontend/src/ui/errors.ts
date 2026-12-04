import { ApiError } from '../contracts/types'
import { errorText } from '../texts/pl'

/** Tekst dla dowolnego błędu akcji: kod z API → pl.ts, błąd sieci → NETWORK, reszta → UNKNOWN. */
export function messageFor(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 401) return errorText('UNAUTHORIZED')
    return errorText(error.code)
  }
  if (error instanceof TypeError) return errorText('NETWORK')
  return errorText(undefined)
}
