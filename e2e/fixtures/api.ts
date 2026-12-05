import type { APIRequestContext } from '@playwright/test'
import { cellToLatLng, greatCircleDistance } from 'h3-js'

/** Środek Żor (jak w `frontend/src/map/GameMap.tsx`): heksy blisko środka nie leżą przy krawędzi `maxBounds`. */
const CITY_CENTER: [number, number] = [50.044, 18.692]

export interface Zorek {
  id: string
  nr: number
  name: string
  lat: number
  lng: number
  hex: string
}

export interface Spot {
  hex: string
  lat: number
  lng: number
}

export interface Scenario {
  /** Wolny heks: bez właściciela, bez eventu, bez Żorka. */
  free: Spot
  /** Jedyny Żorek w swoim heksie; pozycja = współrzędne Żorka (środek mapy po pierwszym odczycie GPS). */
  zorek: Zorek
}

const ALPHABET = 'abcdefghijkmnpqrstuvwxyz23456789'

/** Losowy nick 9 znaków (3–16, R20): `e2e` + 6 znaków. */
export function randomNick(): string {
  let s = 'e2e'
  for (let i = 0; i < 6; i++) s += ALPHABET[Math.floor(Math.random() * ALPHABET.length)]
  return s
}

async function json<T>(api: APIRequestContext, path: string, token?: string): Promise<T> {
  const res = await api.get(path, { headers: token ? { 'X-Player-Token': token } : {} })
  if (!res.ok()) throw new Error(`GET ${path} → ${res.status()} ${await res.text()}`)
  return (await res.json()) as T
}

/** Konto pomocnicze (tylko do odczytu `/api/territory`, które wymaga tokenu). */
async function helperToken(api: APIRequestContext): Promise<string> {
  const res = await api.post('/api/players', { data: { nick: randomNick() } })
  if (res.status() !== 201) throw new Error(`POST /api/players → ${res.status()} ${await res.text()}`)
  return ((await res.json()) as { token: string }).token
}

/** Wybiera heksy do scenariusza na bieżącym stanie bazy (baza dev jest trwała między uruchomieniami). */
export async function pickScenario(api: APIRequestContext): Promise<Scenario> {
  const token = await helperToken(api)
  const [grid, zorki, events, territory] = await Promise.all([
    json<{ cells: string[] }>(api, '/api/hexes'),
    json<Zorek[]>(api, '/api/zorki'),
    json<{ hex: string }[]>(api, '/api/events', token),
    json<{ hex: string }[]>(api, '/api/territory', token),
  ])

  const zorekCount = new Map<string, number>()
  for (const z of zorki) zorekCount.set(z.hex, (zorekCount.get(z.hex) ?? 0) + 1)
  const blocked = new Set([...zorekCount.keys(), ...events.map((e) => e.hex), ...territory.map((h) => h.hex)])

  const distance = (hex: string) => greatCircleDistance(cellToLatLng(hex), CITY_CENTER, 'm')
  const freeHex = grid.cells.filter((h) => !blocked.has(h)).sort((a, b) => distance(a) - distance(b))[0]
  if (!freeHex) throw new Error('Brak wolnego heksa w siatce')
  const [lat, lng] = cellToLatLng(freeHex)

  // Eventy nigdy nie trafiają w heksy Żorków (R7), więc odkrycie heksa Żorka daje dokładnie 10 pkt.
  const zorek = zorki
    .filter((z) => zorekCount.get(z.hex) === 1)
    .sort((a, b) => greatCircleDistance([a.lat, a.lng], CITY_CENTER, 'm') - greatCircleDistance([b.lat, b.lng], CITY_CENTER, 'm'))[0]
  if (!zorek) throw new Error('Brak Żorka, który jest sam w swoim heksie')

  return { free: { hex: freeHex, lat, lng }, zorek }
}
