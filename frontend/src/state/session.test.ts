import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { examples } from '../contracts/examples'
import { PLAYER_TOKEN_KEY, SESSION_EXPIRED_EVENT } from '../api'
import { useSession } from './session'

describe('useSession', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.stubEnv('VITE_API_MOCK', '1')
  })

  it('starts as a new player without a token', () => {
    const { result } = renderHook(() => useSession())
    expect(result.current.hasToken).toBe(false)
  })

  it('registers and stores the token', async () => {
    const { result } = renderHook(() => useSession())

    await act(async () => {
      await result.current.register('Ada')
    })

    expect(localStorage.getItem(PLAYER_TOKEN_KEY)).toBe(examples.register.token)
    expect(result.current.hasToken).toBe(true)
  })

  it('clears the session when the API reports an expired token', () => {
    localStorage.setItem(PLAYER_TOKEN_KEY, 'expired-token')
    const { result } = renderHook(() => useSession())
    expect(result.current.hasToken).toBe(true)

    act(() => window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT)))

    expect(result.current.hasToken).toBe(false)
  })
})
