import { examples } from './examples'

// Spójność przykładów, na których działa tryb mock (VITE_API_MOCK=1) — R7, R8, R10, R17.
describe('contracts/examples', () => {
  const grid = new Set(examples.hexes.cells)
  const zorekHexes = new Set(examples.zorki.map((z) => z.hex))

  it('siatka ma rozdzielczość 9 i unikalne komórki', () => {
    expect(examples.hexes.resolution).toBe(9)
    expect(grid.size).toBe(examples.hexes.cells.length)
  })

  it('Żorki leżą w siatce i są posortowane po nr', () => {
    for (const z of examples.zorki) expect(grid.has(z.hex)).toBe(true)
    const nrs = examples.zorki.map((z) => z.nr)
    expect(nrs).toEqual([...nrs].sort((a, b) => a - b))
  })

  it('eventy są w siatce, poza heksami Żorków, bez powtórzeń, z mnożnikiem 2/3/5', () => {
    const hexes = examples.events.map((e) => e.hex)
    expect(new Set(hexes).size).toBe(hexes.length)
    for (const e of examples.events) {
      expect(grid.has(e.hex)).toBe(true)
      expect(zorekHexes.has(e.hex)).toBe(false)
      expect([2, 3, 5]).toContain(e.multiplier)
      expect(e.id).toBeTruthy()
      expect(['SYSTEM', 'ADMIN']).toContain(e.source)
      expect(e.title).toBeTruthy()
      expect(e.description).toBeTruthy()
      expect(e.rewardPoints).toBeGreaterThanOrEqual(0)
    }
  })

  it('admin event mock example has a city hex and complete management fields', () => {
    expect(grid.has(examples.adminEvent.hex)).toBe(true)
    expect(examples.adminEvent.id).toBeTruthy()
    expect(examples.adminEvent.title).toBeTruthy()
    expect(examples.adminEvent.description).toBeTruthy()
    expect(examples.adminEvent.rewardPoints).toBeGreaterThanOrEqual(0)
    expect(['SCHEDULED', 'ACTIVE', 'ENDED', 'CANCELLED']).toContain(examples.adminEvent.status)
    expect(examples.adminEvent.cancelledAt).toBeNull()
    expect(examples.adminSession.token).toBeTruthy()
  })

  // Heksy Żorków da się przejmować (decyzja 2026-12-05), więc terytorium może je obejmować.
  it('terytorium jest w siatce', () => {
    for (const t of examples.territory) {
      expect(grid.has(t.hex)).toBe(true)
    }
  })

  it('heksy gracza z me są w terytorium z jego nickiem', () => {
    for (const h of examples.me.hexes) {
      const t = examples.territory.find((x) => x.hex === h.hex)
      expect(t?.ownerNick).toBe(examples.me.nick)
    }
  })

  it('odebrane Żorki z me istnieją', () => {
    const ids = new Set(examples.zorki.map((z) => z.id))
    for (const id of Object.keys(examples.me.collection)) expect(ids.has(id)).toBe(true)
  })

  it('błąd ma kształt { error, message }', () => {
    expect(examples.error).toEqual({ error: 'SHIELDED', message: expect.any(String) })
  })
})
