// Zaślepki modułów B (sesja, stan gry, mapa, akcje) do czasu integracji C4.
// C4 podmienia importy w App.tsx na `../state/session`, `../state/game`, `../map/GameMap`, `../api`.
import { useMemo, useState } from 'react'
import type { GameActions, GameMapProps, GameState, Session } from '../../contracts/game'
import type { Me } from '../../contracts/types'

const SAMPLE_ME: Me = {
  id: 'stub',
  nick: 'Gość',
  balance: 120,
  total: 340,
  guild: null,
  hexes: [],
  collection: {},
  cooldowns: {},
}

export function useSessionStub(): Session {
  const [hasToken, setHasToken] = useState(false)
  return useMemo(
    () => ({
      hasToken,
      register: async () => setHasToken(true),
    }),
    [hasToken],
  )
}

export function useGameStub(): GameState {
  return useMemo(
    () => ({
      me: SAMPLE_ME,
      zorki: [],
      revealed: [],
      events: [],
      territory: [],
      currentHex: null,
      position: null,
      gpsStatus: 'pending',
      isPresent: () => false,
      refresh: async () => {},
    }),
    [],
  )
}

export function GameMapStub({ selectedHex }: GameMapProps) {
  return (
    <div className="map-stub" data-testid="map">
      Mapa (zaślepka B2){selectedHex ? ` — ${selectedHex}` : ''}
    </div>
  )
}

const notReady = () => Promise.reject(new Error('stub'))

export const actionsStub: GameActions = {
  claim: notReady,
  upgrade: notReady,
  attack: notReady,
  abandon: notReady,
  collect: notReady,
  myGuild: async () => null,
  createGuild: notReady,
  joinGuild: notReady,
  leaveGuild: notReady,
  ranking: async () => ({ players: [], guilds: [] }),
}
