import { describe, expect, it } from 'vitest'
import { examples } from '../contracts/examples'
import { getFogHexes, isHexRevealed } from '.'

describe('fog geo', () => {
  const now = new Date('2026-12-05T12:00:00Z')
  const revealed = [
    { hex: examples.hexes.cells[0], until: '2026-12-05T22:00:00Z' },
  ]

  it('counts one revealed hex among three as two fog polygons', () => {
    const cells = examples.hexes.cells.slice(0, 3)
    expect(getFogHexes(cells, revealed, now)).toEqual([
      examples.hexes.cells[1],
      examples.hexes.cells[2],
    ])
  })

  it('puts a hex with a past reveal under fog', () => {
    expect(isHexRevealed(examples.hexes.cells[0], [
      { hex: examples.hexes.cells[0], until: '2026-12-05T11:59:59Z' },
    ], now)).toBe(false)
  })

  it('keeps a hex revealed until the exact future time', () => {
    expect(isHexRevealed(examples.hexes.cells[0], revealed, now)).toBe(true)
  })

  it('keeps a hex revealed for 11 h 59 min and fogs it at the 12-hour expiry', () => {
    const visitedAt = Date.parse('2026-12-05T00:00:00Z')
    const expiresAt = new Date(visitedAt + 12 * 60 * 60 * 1000).toISOString()
    const entry = [{ hex: examples.hexes.cells[0], until: expiresAt }]

    expect(isHexRevealed(examples.hexes.cells[0], entry, visitedAt + 12 * 60 * 60 * 1000 - 60_000)).toBe(true)
    expect(isHexRevealed(examples.hexes.cells[0], entry, visitedAt + 12 * 60 * 60 * 1000)).toBe(false)
    expect(getFogHexes([examples.hexes.cells[0]], entry, visitedAt + 12 * 60 * 60 * 1000)).toEqual([
      examples.hexes.cells[0],
    ])
  })
})
