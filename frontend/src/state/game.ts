import { useCallback, useEffect, useState } from 'react'
import { api } from '../api'
import type { GameState } from '../contracts/game'
import type { GameEvent, HexId, Me, RevealedHex, TerritoryHex, Zorek } from '../contracts/types'
import { useGps } from '../gps'
import { useVisits } from './visits'

export function isPresentAt(
  hex: HexId,
  acceptedVisit: { hex: HexId; at: number } | null,
  now: number = Date.now(),
): boolean {
  return acceptedVisit?.hex === hex && now - acceptedVisit.at < 2 * 60_000
}

export function useGame(): GameState {
  const gps = useGps()
  const visits = useVisits(gps.reading)
  const [me, setMe] = useState<Me | null>(null)
  const [zorki, setZorki] = useState<Zorek[]>([])
  const [revealed, setRevealed] = useState<RevealedHex[]>([])
  const [events, setEvents] = useState<GameEvent[]>([])
  const [territory, setTerritory] = useState<TerritoryHex[]>([])

  const refresh = useCallback(async () => {
    const [nextMe, nextZorki, nextRevealed, nextEvents, nextTerritory] = await Promise.all([
      api.getMe(),
      api.getZorki(),
      api.getRevealed(),
      api.getEvents(),
      api.getTerritory(),
    ])
    setMe(nextMe)
    setZorki(nextZorki)
    setRevealed(nextRevealed.hexes)
    setEvents(nextEvents)
    setTerritory(nextTerritory)
  }, [])

  useEffect(() => {
    const reportRefreshFailure = (error: unknown) => console.error('Failed to refresh game state', error)
    void refresh().catch(reportRefreshFailure)
    const timer = window.setInterval(() => void refresh().catch(reportRefreshFailure), 30_000)
    return () => window.clearInterval(timer)
  }, [refresh])

  // Po przyjętej wizycie saldo, mgła i obecność zmieniają się od razu (R6, R9), bez czekania na 30 s.
  const lastVisit = visits.lastVisit
  useEffect(() => {
    if (!lastVisit?.accepted) return
    void refresh().catch((error: unknown) => console.error('Failed to refresh game state', error))
  }, [lastVisit, refresh])

  return {
    me,
    zorki,
    revealed,
    events,
    territory,
    currentHex: visits.currentHex,
    position: gps.reading,
    gpsStatus: gps.status,
    isPresent: (hex) => isPresentAt(hex, visits.acceptedVisit),
    refresh,
  }
}
