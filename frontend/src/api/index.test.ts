import { beforeEach, describe, expect, it, vi } from 'vitest'
import { examples } from '../contracts/examples'
import { actions, api, getPlayerToken, PLAYER_TOKEN_KEY, registerPlayer } from '.'
import { ZOREK_COLLECTED_EVENT } from './events'

describe('API client', () => {
  beforeEach(() => {
    vi.unstubAllGlobals()
    vi.stubEnv('VITE_API_MOCK', '')
    localStorage.clear()
  })

  it('sends the player token header', async () => {
    localStorage.setItem(PLAYER_TOKEN_KEY, 'secret-token')
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(examples.me), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }))
    vi.stubGlobal('fetch', fetchMock)

    await api.getMe()

    expect(fetchMock).toHaveBeenCalledOnce()
    expect(fetchMock.mock.calls[0][1].headers.get('X-Player-Token')).toBe('secret-token')
  })

  it('announces a successful Żorek collection with its points, and not a failed one', async () => {
    const listener = vi.fn()
    window.addEventListener(ZOREK_COLLECTED_EVENT, listener)
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify(examples.collect), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: 'COOLDOWN', message: 'Odnowienie' }), {
        status: 409,
        headers: { 'Content-Type': 'application/json' },
      })))

    expect(await actions.collect('1')).toEqual(examples.collect)
    await expect(actions.collect('1')).rejects.toMatchObject({ code: 'COOLDOWN', status: 409 })
    window.removeEventListener(ZOREK_COLLECTED_EVENT, listener)

    expect(listener).toHaveBeenCalledOnce()
    expect((listener.mock.calls[0][0] as CustomEvent).detail).toEqual({ zorekId: '1', points: 50, firstTime: true })
  })

  it('throws ApiError for a conflict response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(
      JSON.stringify({ error: 'SHIELDED', message: 'Tarcza' }),
      { status: 409, headers: { 'Content-Type': 'application/json' } },
    )))

    await expect(api.actions.attack('hex', 1)).rejects.toMatchObject({
      code: 'SHIELDED',
      status: 409,
    })
  })

  it('preserves the API error code and status for an unauthorized response', async () => {
    localStorage.setItem(PLAYER_TOKEN_KEY, 'expired-token')
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(
      JSON.stringify({ error: 'UNAUTHORIZED', message: 'Token nieprawidłowy' }),
      { status: 401, headers: { 'Content-Type': 'application/json' } },
    )))

    await expect(api.getMe()).rejects.toMatchObject({
      name: 'ApiError',
      code: 'UNAUTHORIZED',
      status: 401,
    })
    expect(localStorage.getItem(PLAYER_TOKEN_KEY)).toBeNull()
  })

  it('represents a missing guild as null but does not suppress 401', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(
        JSON.stringify({ error: 'NOT_FOUND', message: 'Brak gildii' }),
        { status: 404, headers: { 'Content-Type': 'application/json' } },
      ))
      .mockResolvedValueOnce(new Response(
        JSON.stringify({ error: 'UNAUTHORIZED', message: 'Token nieprawidłowy' }),
        { status: 401, headers: { 'Content-Type': 'application/json' } },
      ))
    vi.stubGlobal('fetch', fetchMock)

    await expect(actions.myGuild()).resolves.toBeNull()
    await expect(actions.myGuild()).rejects.toMatchObject({ code: 'UNAUTHORIZED', status: 401 })
  })

  it('maps all contract endpoints, sends token except during registration, and omits coordinates from visits', async () => {
    localStorage.setItem(PLAYER_TOKEN_KEY, 'player-token')
    const fetchMock = vi.fn().mockImplementation((_path: string, init: RequestInit) => {
      const status = init.method === 'DELETE' || init.body === undefined && init.method === 'POST' && _path === '/api/guilds/leave'
        ? 204
        : 200
      return Promise.resolve(new Response(status === 204 ? null : '{}', { status }))
    })
    vi.stubGlobal('fetch', fetchMock)

    await registerPlayer('Ada')
    await api.getMe()
    await api.getHexes()
    await api.getZorki()
    await api.visit('hex-a', 30)
    await api.getRevealed()
    await api.getEvents()
    await api.getTerritory()
    await actions.claim('hex-a')
    await actions.upgrade('hex-a', 'INCOME')
    await actions.attack('hex-a', 7)
    await actions.abandon('hex-a')
    await actions.collect('zorek-a')
    await actions.myGuild()
    await actions.createGuild('Żory')
    await actions.joinGuild('ABC123')
    await actions.leaveGuild()
    await actions.ranking()

    const calls = fetchMock.mock.calls
    expect(calls.map(([path, init]) => [path, init.method ?? 'GET'])).toEqual([
      ['/api/players', 'POST'],
      ['/api/me', 'GET'],
      ['/api/hexes', 'GET'],
      ['/api/zorki', 'GET'],
      ['/api/visits', 'POST'],
      ['/api/me/revealed', 'GET'],
      ['/api/events', 'GET'],
      ['/api/territory', 'GET'],
      ['/api/hexes/hex-a/claim', 'POST'],
      ['/api/hexes/hex-a/upgrade', 'POST'],
      ['/api/hexes/hex-a/attack', 'POST'],
      ['/api/hexes/hex-a', 'DELETE'],
      ['/api/zorki/zorek-a/collect', 'POST'],
      ['/api/guilds/mine', 'GET'],
      ['/api/guilds', 'POST'],
      ['/api/guilds/join', 'POST'],
      ['/api/guilds/leave', 'POST'],
      ['/api/ranking', 'GET'],
    ])
    expect(new Headers(calls[0][1].headers).get('X-Player-Token')).toBeNull()
    expect(calls.slice(1).every(([, init]) =>
      new Headers(init.headers).get('X-Player-Token') === 'player-token',
    )).toBe(true)
    expect(JSON.parse(calls[4][1].body as string)).toEqual({ hex: 'hex-a', accuracy: 30 })
    expect(calls[4][1].body).not.toMatch(/\blat\b|\blng\b/)
    expect(JSON.parse(calls[9][1].body as string)).toEqual({ path: 'INCOME' })
    expect(JSON.parse(calls[10][1].body as string)).toEqual({ points: 7 })
    expect(JSON.parse(calls[14][1].body as string)).toEqual({ name: 'Żory' })
    expect(JSON.parse(calls[15][1].body as string)).toEqual({ code: 'ABC123' })
  })

  it('returns mock examples and stores no request coordinates', async () => {
    vi.stubEnv('VITE_API_MOCK', '1')
    const visit = await api.visit('881e1a4b1fffff', 30)
    expect(visit).toEqual(examples.visit)
  })

  it('serves endpoint examples in mock mode without calling fetch', async () => {
    vi.stubEnv('VITE_API_MOCK', '1')
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    expect(await registerPlayer('Ada')).toEqual(examples.register)
    expect(await api.getMe()).toEqual(examples.me)
    expect(await api.getHexes()).toEqual(examples.hexes)
    expect(await api.getZorki()).toEqual(examples.zorki)
    expect(await api.getRevealed()).toEqual(examples.revealed)
    expect(await api.getEvents()).toEqual(examples.events)
    expect(await api.getTerritory()).toEqual(examples.territory)
    expect(await actions.claim('hex-a')).toEqual(examples.claim)
    expect(await actions.upgrade('hex-a', 'INCOME')).toEqual(examples.upgrade)
    expect(await actions.attack('hex-a', 1)).toEqual(examples.attack)
    expect(await actions.collect('zorek-a')).toEqual(examples.collect)
    expect(await actions.myGuild()).toEqual(examples.guild)
    expect(await actions.createGuild('Żory')).toEqual(examples.guild)
    expect(await actions.joinGuild('ABC123')).toEqual(examples.guild)
    expect(await actions.abandon('hex-a')).toBeUndefined()
    expect(await actions.leaveGuild()).toBeUndefined()
    expect(await actions.ranking()).toEqual(examples.ranking)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('reports no token as a new player', () => {
    expect(getPlayerToken()).toBeNull()
  })
})
