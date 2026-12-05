// Kontrakt między UI (C) a stanem gry (B): co zwraca `useGame()` z `frontend/src/state/game.ts` (B4)
// i czym są akcje wywoływane przez panele C. Właściciel: sesja główna. Zmiana = prośba w docs/requests/.
import type {
  AttackResult,
  CollectResult,
  GameEvent,
  GpsStatus,
  PositionReading,
  Guild,
  HexId,
  HexPath,
  Me,
  OwnedHex,
  Ranking,
  RevealedHex,
  TerritoryHex,
  UpgradeResult,
  Zorek,
} from './types'

export interface GameState {
  /** null = brak tokenu albo jeszcze ładuje. */
  me: Me | null
  zorki: Zorek[]
  revealed: RevealedHex[]
  events: GameEvent[]
  territory: TerritoryHex[]
  /** Heks pod graczem z ostatniego dobrego odczytu GPS. */
  currentHex: HexId | null
  /** Ostatni odczyt GPS (znacznik gracza na mapie). Zostaje w przeglądarce, nie trafia do API (R24). */
  position: PositionReading | null
  gpsStatus: GpsStatus
  /** Ostatnia przyjęta wizyta w `hex` nie starsza niż 2 min (R9 słownika: obecność). */
  isPresent(hex: HexId): boolean
  /** Odświeża me i territory (po akcjach). */
  refresh(): Promise<void>
}

/** Propsy mapy B (`frontend/src/map/GameMap.tsx`): dotknięcie heksa otwiera panel C2. */
export interface GameMapProps {
  game: GameState
  selectedHex: HexId | null
  onSelectHex(hex: HexId): void
}

/** Sesja gracza (B1, `frontend/src/state/session.ts`): token w localStorage (R20). */
export interface Session {
  /** false = „nowy gracz” → ekran nicku. */
  hasToken: boolean
  /** POST /api/players + zapis tokenu. Rzuca ApiError (NICK_TAKEN, INVALID). */
  register(nick: string): Promise<void>
}

/** Akcje gry (klient API B1). Rzucają `ApiError` z `code`. */
export interface GameActions {
  claim(hex: HexId): Promise<OwnedHex>
  upgrade(hex: HexId, path: HexPath): Promise<UpgradeResult>
  attack(hex: HexId, points: number): Promise<AttackResult>
  abandon(hex: HexId): Promise<void>
  collect(zorekId: string): Promise<CollectResult>
  myGuild(): Promise<Guild | null>
  createGuild(name: string): Promise<Guild>
  joinGuild(code: string): Promise<Guild>
  leaveGuild(): Promise<void>
  ranking(): Promise<Ranking>
}
