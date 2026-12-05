// Przykładowe odpowiedzi API z contracts/examples/*.json (docs/CONTRACTS.md), typowane kontraktem.
// Źródło trybu mock (VITE_API_MOCK=1, B1) i danych do testów. Właściciel: sesja główna.
// Ten sam katalog sprawdza backend (ContractExamplesTest), więc front i backend widzą te same kształty.
import attack from '../../../contracts/examples/attack.json'
import adminEvent from '../../../contracts/examples/admin-event.json'
import adminSession from '../../../contracts/examples/admin-session.json'
import claim from '../../../contracts/examples/claim.json'
import collect from '../../../contracts/examples/collect.json'
import error from '../../../contracts/examples/error.json'
import events from '../../../contracts/examples/events.json'
import guild from '../../../contracts/examples/guild.json'
import hexes from '../../../contracts/examples/hexes.json'
import me from '../../../contracts/examples/me.json'
import register from '../../../contracts/examples/players.post.json'
import ranking from '../../../contracts/examples/ranking.json'
import revealed from '../../../contracts/examples/revealed.json'
import territory from '../../../contracts/examples/territory.json'
import upgrade from '../../../contracts/examples/upgrade.json'
import visit from '../../../contracts/examples/visit.json'
import zorki from '../../../contracts/examples/zorki.json'
import type {
  AdminEvent,
  AdminSession,
  ApiErrorBody,
  AttackResult,
  CollectResult,
  GameEvent,
  Guild,
  HexId,
  Me,
  OwnedHex,
  Ranking,
  RegisterResult,
  RevealedHex,
  TerritoryHex,
  UpgradeResult,
  VisitResult,
  Zorek,
} from './types'

/** Typ T z poszerzonymi literałami ('DEFENSE' → string, 3 → number): tak TS typuje importowany JSON. */
type Widen<T> = T extends string
  ? string
  : T extends number
    ? number
    : T extends boolean
      ? boolean
      : T extends null
        ? null
        : T extends readonly (infer U)[]
          ? Widen<U>[]
          : T extends object
            ? { [K in keyof T]: Widen<T[K]> }
            : T

/** Sprawdza w czasie kompilacji (tsc -b w `npm run build`), że JSON ma kształt T, i zwraca go jako T. */
function typed<T>(json: Widen<T>): T {
  return json as T
}

export const examples = {
  adminSession: typed<AdminSession>(adminSession),
  adminEvent: typed<AdminEvent>(adminEvent),
  register: typed<RegisterResult>(register),
  me: typed<Me>(me),
  hexes: typed<{ resolution: number; cells: HexId[] }>(hexes),
  zorki: typed<Zorek[]>(zorki),
  visit: typed<VisitResult>(visit),
  revealed: typed<{ hexes: RevealedHex[] }>(revealed),
  events: typed<GameEvent[]>(events),
  collect: typed<CollectResult>(collect),
  territory: typed<TerritoryHex[]>(territory),
  claim: typed<OwnedHex>(claim),
  upgrade: typed<UpgradeResult>(upgrade),
  attack: typed<AttackResult>(attack),
  guild: typed<Guild>(guild),
  ranking: typed<Ranking>(ranking),
  error: typed<ApiErrorBody>(error),
}

export type Examples = typeof examples
