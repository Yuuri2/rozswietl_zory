// Typy kontraktu API — opis: docs/CONTRACTS.md; przykłady: contracts/examples/*.json (examples.ts);
// odpowiedniki Java: backend/src/main/java/hackathon/ksse/cmbtb/contract/.
// Właściciel: sesja główna (Etap 0, na bazie wersji sesji C). Zmiana = prośba w docs/requests/.

export type HexId = string
export type IsoDate = string
export type ZorekId = string
export type HexPath = 'INCOME' | 'DEFENSE'

export interface GuildRef {
  id: string
  name: string
  color: string
}

export interface GuildMember {
  nick: string
  hexCount: number
}

export interface Guild {
  id: string
  name: string
  color: string
  code: string
  members: GuildMember[]
  hexCount: number
}

export interface OwnedHex {
  hex: HexId
  path: HexPath | null
  level: number
  incomePerHour: number
  defense: number
  damage: number
  shieldUntil: IsoDate | null
  claimedAt: IsoDate
}

export interface Me {
  id: string
  nick: string
  balance: number
  total: number
  guild: GuildRef | null
  hexes: OwnedHex[]
  collection: Record<ZorekId, IsoDate>
  cooldowns: Record<ZorekId, IsoDate>
}

export interface Player {
  id: string
  nick: string
}

export interface RegisterResult {
  player: Player
  token: string
}

export interface Zorek {
  id: ZorekId
  nr: number
  name: string
  lat: number
  lng: number
  hex: HexId
  description: string
  funFact: string
  photo: string | null
}

export interface VisitResult {
  accepted: boolean
  discovered: boolean
  points: number
  eventBonus: number
  multiplier: number
  balance: number
  revealedUntil: IsoDate
}

export interface RevealedHex {
  hex: HexId
  until: IsoDate
}

export interface GameEvent {
  id: string
  source: 'SYSTEM' | 'ADMIN'
  hex: HexId
  title: string
  description: string
  rewardPoints: number
  multiplier: 1 | 2 | 3 | 5
  startsAt: IsoDate
  endsAt: IsoDate
}

export type AdminEventStatus = 'SCHEDULED' | 'ACTIVE' | 'ENDED' | 'CANCELLED'

export interface AdminSession {
  token: string
  expiresAt: IsoDate
}

export interface AdminEvent {
  id: string
  hex: HexId
  title: string
  description: string
  rewardPoints: number
  startsAt: IsoDate
  endsAt: IsoDate
  status: AdminEventStatus
  createdAt: IsoDate
  updatedAt: IsoDate
  cancelledAt: IsoDate | null
}

export interface AdminEventRequest {
  hex: HexId
  title: string
  description: string
  rewardPoints: number
  startsAt: IsoDate
  endsAt: IsoDate
}

export interface TerritoryHex {
  hex: HexId
  guild: GuildRef | null
  /** Tylko dla własnej gildii; inni dostają null. */
  ownerNick: string | null
  path: HexPath | null
  level: number
  defense: number
  damage: number
  shieldUntil: IsoDate | null
}

export interface CollectResult {
  points: number
  balance: number
  firstTime: boolean
  nextAt: IsoDate
}

export interface UpgradeResult {
  hex: OwnedHex
  balance: number
}

export interface AttackResult {
  captured: boolean
  damage: number
  defense: number
  balance: number
}

export interface RankingPlayer {
  nick: string
  total: number
  guildName: string | null
}

export interface RankingGuild {
  name: string
  color: string
  hexCount: number
  total: number
}

export interface Ranking {
  players: RankingPlayer[]
  guilds: RankingGuild[]
}

export type ErrorCode =
  | 'NOT_PRESENT'
  | 'LIMIT_REACHED'
  | 'NOT_ENOUGH_POINTS'
  | 'SHIELDED'
  | 'SAME_GUILD'
  | 'PATH_LOCKED'
  | 'MAX_LEVEL'
  | 'COOLDOWN'
  | 'NOT_FREE'
  | 'NOT_OWNER'
  | 'NOT_IN_CITY'
  | 'NICK_TAKEN'
  | 'NAME_TAKEN'
  | 'GUILD_FULL'
  | 'ALREADY_IN_GUILD'
  | 'INVALID'
  | 'UNAUTHORIZED'
  | 'NOT_FOUND'
  | 'RATE_LIMITED'
  | 'EVENT_CONFLICT'

export interface ApiErrorBody {
  error: ErrorCode | string
  message: string
}

/** Błąd rzucany przez klienta API (B1): `code` z ciała odpowiedzi, `status` HTTP. */
export class ApiError extends Error {
  readonly code: string
  readonly status: number

  constructor(code: string, status: number, message = code) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = status
  }
}

export interface PositionReading {
  lat: number
  lng: number
  accuracy: number
  timestamp: number
}

export type GpsStatus = 'pending' | 'granted' | 'denied' | 'unavailable'
