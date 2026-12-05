import { examples } from '../contracts/examples'
import type { AdminEvent, AdminEventRequest, AdminSession } from '../contracts/types'
import type { GameActions } from '../contracts/game'
import {
  ApiError,
  type AttackResult,
  type CollectResult,
  type Guild,
  type HexId,
  type HexPath,
  type Me,
  type OwnedHex,
  type Ranking,
  type RegisterResult,
  type RevealedHex,
  type TerritoryHex,
  type UpgradeResult,
  type VisitResult,
  type Zorek,
} from '../contracts/types'
import { ZOREK_COLLECTED_EVENT, type ZorekCollectedDetail } from './events'

export const PLAYER_TOKEN_KEY = 'playerToken'
export const SESSION_EXPIRED_EVENT = 'player-session-expired'

export function getPlayerToken(): string | null {
  return localStorage.getItem(PLAYER_TOKEN_KEY)
}

function isMockMode(): boolean {
  return import.meta.env.VITE_API_MOCK === '1'
}

async function readResponse<T>(response: Response): Promise<T> {
  if (response.ok) {
    if (response.status === 204) return undefined as T
    return (await response.json()) as T
  }

  let body: { error?: string; message?: string } = {}
  try {
    body = (await response.json()) as { error?: string; message?: string }
  } catch {
    body = {}
  }
  throw new ApiError(body.error ?? 'NOT_FOUND', response.status, body.message ?? body.error ?? 'NOT_FOUND')
}

async function request<T>(path: string, init: RequestInit = {}, withToken = true): Promise<T> {
  if (isMockMode()) return mockRequest<T>(path, init)

  const headers = new Headers(init.headers)
  headers.set('Accept', 'application/json')
  if (init.body) headers.set('Content-Type', 'application/json')
  const token = getPlayerToken()
  if (withToken && token) headers.set('X-Player-Token', token)

  const response = await fetch(path, { ...init, headers })
  if (withToken && response.status === 401) {
    localStorage.removeItem(PLAYER_TOKEN_KEY)
    window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT))
  }
  return readResponse<T>(response)
}

function mockRequest<T>(path: string, init: RequestInit): Promise<T> {
  const method = init.method ?? 'GET'
  let value: unknown

  if (path === '/api/admin/session' && method === 'POST') value = examples.adminSession
  else if (path === '/api/admin/events' && method === 'GET') value = [examples.adminEvent]
  else if (path === '/api/admin/events' && method === 'POST') value = examples.adminEvent
  else if (/^\/api\/admin\/events\/[^/]+$/.test(path) && method === 'PUT') value = examples.adminEvent
  else if (/^\/api\/admin\/events\/[^/]+$/.test(path) && method === 'DELETE') {
    value = { ...examples.adminEvent, status: 'CANCELLED', cancelledAt: examples.adminEvent.updatedAt }
  }
  else if (path === '/api/admin/session' && method === 'DELETE') value = undefined
  else if (path === '/api/players' && method === 'POST') value = examples.register
  else if (path === '/api/me') value = examples.me
  else if (path === '/api/hexes') value = examples.hexes
  else if (path === '/api/zorki') value = examples.zorki
  else if (path === '/api/visits' && method === 'POST') value = examples.visit
  else if (path === '/api/me/revealed') value = examples.revealed
  else if (path === '/api/events') value = examples.events
  else if (path === '/api/territory') value = examples.territory
  else if (path.startsWith('/api/zorki/') && path.endsWith('/collect')) value = examples.collect
  else if (path.startsWith('/api/hexes/') && path.endsWith('/claim')) value = examples.claim
  else if (path.startsWith('/api/hexes/') && path.endsWith('/upgrade')) value = examples.upgrade
  else if (path.startsWith('/api/hexes/') && path.endsWith('/attack')) value = examples.attack
  else if (path === '/api/guilds/mine') value = examples.guild
  else if (path === '/api/guilds' && method === 'POST') value = examples.guild
  else if (path === '/api/guilds/join') value = examples.guild
  else if (path === '/api/guilds/leave') value = undefined
  else if (path === '/api/ranking') value = examples.ranking
  else if (method === 'DELETE' && path.startsWith('/api/hexes/')) value = undefined
  else return Promise.reject(new ApiError('NOT_FOUND', 404, 'NOT_FOUND'))

  return Promise.resolve(value as T)
}

async function adminRequest<T>(path: string, token: string | null, init: RequestInit = {}): Promise<T> {
  if (isMockMode()) return mockRequest<T>(path, init)
  const headers = new Headers(init.headers)
  headers.set('Accept', 'application/json')
  if (init.body) headers.set('Content-Type', 'application/json')
  if (token) headers.set('X-Admin-Token', token)
  const response = await fetch(path, { ...init, headers })
  return readResponse<T>(response)
}

export const adminApi = {
  login: (username: string, password: string) =>
    adminRequest<AdminSession>(
      '/api/admin/session',
      null,
      { method: 'POST', body: JSON.stringify({ username, password }) },
    ),
  logout: (token: string) => adminRequest<void>('/api/admin/session', token, { method: 'DELETE' }),
  listEvents: (token: string) => adminRequest<AdminEvent[]>('/api/admin/events', token),
  createEvent: (token: string, event: AdminEventRequest) =>
    adminRequest<AdminEvent>('/api/admin/events', token, { method: 'POST', body: JSON.stringify(event) }),
  updateEvent: (token: string, id: string, event: AdminEventRequest) =>
    adminRequest<AdminEvent>(`/api/admin/events/${encodeURIComponent(id)}`, token, {
      method: 'PUT',
      body: JSON.stringify(event),
    }),
  cancelEvent: (token: string, id: string) =>
    adminRequest<AdminEvent>(`/api/admin/events/${encodeURIComponent(id)}`, token, { method: 'DELETE' }),
}

export async function registerPlayer(nick: string): Promise<RegisterResult> {
  return request<RegisterResult>(
    '/api/players',
    { method: 'POST', body: JSON.stringify({ nick }) },
    false,
  )
}

export const actions: GameActions = {
  claim: (hex: HexId) => request<OwnedHex>(`/api/hexes/${encodeURIComponent(hex)}/claim`, { method: 'POST' }),
  upgrade: (hex: HexId, path: HexPath) =>
    request<UpgradeResult>(`/api/hexes/${encodeURIComponent(hex)}/upgrade`, {
      method: 'POST',
      body: JSON.stringify({ path }),
    }),
  attack: (hex: HexId, points: number) =>
    request<AttackResult>(`/api/hexes/${encodeURIComponent(hex)}/attack`, {
      method: 'POST',
      body: JSON.stringify({ points }),
    }),
  abandon: (hex: HexId) =>
    request<void>(`/api/hexes/${encodeURIComponent(hex)}`, { method: 'DELETE' }),
  collect: async (zorekId: string) => {
    const result = await request<CollectResult>(`/api/zorki/${encodeURIComponent(zorekId)}/collect`, { method: 'POST' })
    const detail: ZorekCollectedDetail = { zorekId, points: result.points, firstTime: result.firstTime }
    window.dispatchEvent(new CustomEvent(ZOREK_COLLECTED_EVENT, { detail }))
    return result
  },
  myGuild: async () => {
    if (isMockMode()) return examples.guild
    try {
      return await request<Guild>('/api/guilds/mine')
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return null
      throw error
    }
  },
  createGuild: (name: string) =>
    request<Guild>('/api/guilds', { method: 'POST', body: JSON.stringify({ name }) }),
  joinGuild: (code: string) =>
    request<Guild>('/api/guilds/join', { method: 'POST', body: JSON.stringify({ code }) }),
  leaveGuild: () => request<void>('/api/guilds/leave', { method: 'POST' }),
  ranking: () => request<Ranking>('/api/ranking'),
}

export const api = {
  registerPlayer,
  getMe: () => request<Me>('/api/me'),
  getHexes: () => request<{ resolution: number; cells: HexId[] }>('/api/hexes'),
  getZorki: () => request<Zorek[]>('/api/zorki'),
  visit: (hex: HexId, accuracy: number) =>
    request<VisitResult>('/api/visits', {
      method: 'POST',
      body: JSON.stringify({ hex, accuracy }),
    }),
  getRevealed: () => request<{ hexes: RevealedHex[] }>('/api/me/revealed'),
  getEvents: () => request<import('../contracts/types').GameEvent[]>('/api/events'),
  getTerritory: () => request<TerritoryHex[]>('/api/territory'),
  actions,
}
