// Liczby gry potrzebne w UI (podgląd kosztów i limitów). Źródło prawdy: backend `game.*` (SPEC R26).
export const RULES = {
  maxHexes: 5,
  maxLevel: 5,
  upgradeCostFactor: 50,
  baseDefense: 50,
  defensePerLevel: 100,
  baseIncome: 5,
  guildMaxMembers: 30,
  zorekCount: 32,
  nickMin: 3,
  nickMax: 16,
  guildNameMin: 3,
  guildNameMax: 24,
  guildCodeLength: 6,
} as const

/** Koszt ulepszenia do poziomu n: 50·n² (R12). */
export function upgradeCost(level: number): number {
  return RULES.upgradeCostFactor * level * level
}

/** Obrona heksa na ścieżce Obrony poziomu n: 50 + 100n (R12). */
export function defenseAt(level: number): number {
  return RULES.baseDefense + RULES.defensePerLevel * level
}

/** Przychód poziomu n przed spadkiem: 5 × (1 + 0,5n) (R12). */
export function incomeAt(level: number): number {
  return RULES.baseIncome * (1 + 0.5 * level)
}
