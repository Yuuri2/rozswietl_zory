import { useEffect, useMemo, useState } from 'react'
import { getPlayerToken, PLAYER_TOKEN_KEY, registerPlayer, SESSION_EXPIRED_EVENT } from '../api'
import type { Session } from '../contracts/game'

export function useSession(): Session {
  const [hasToken, setHasToken] = useState(() => getPlayerToken() !== null)

  useEffect(() => {
    const handleExpired = () => setHasToken(false)
    window.addEventListener(SESSION_EXPIRED_EVENT, handleExpired)
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, handleExpired)
  }, [])

  return useMemo(
    () => ({
      hasToken,
      register: async (nick: string) => {
        const result = await registerPlayer(nick)
        localStorage.setItem(PLAYER_TOKEN_KEY, result.token)
        setHasToken(true)
      },
    }),
    [hasToken],
  )
}
