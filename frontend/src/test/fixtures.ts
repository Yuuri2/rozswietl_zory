import type { Me, OwnedHex } from '../contracts/types'

export function ownedHex(over: Partial<OwnedHex> = {}): OwnedHex {
  return {
    hex: '891e2a0a0a3ffff',
    path: null,
    level: 0,
    incomePerHour: 5,
    defense: 50,
    damage: 0,
    shieldUntil: null,
    claimedAt: '2026-12-04T10:00:00Z',
    ...over,
  }
}

export function me(over: Partial<Me> = {}): Me {
  return {
    id: 'p1',
    nick: 'Ala',
    balance: 120,
    total: 340,
    guild: null,
    hexes: [],
    collection: {},
    cooldowns: {},
    ...over,
  }
}
