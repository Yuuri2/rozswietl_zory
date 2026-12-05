import { act, render, screen } from '@testing-library/react'
import { gridDisk } from 'h3-js'
import { afterEach, beforeEach, vi } from 'vitest'
import { examples } from '../contracts/examples'
import type { TerritoryHex } from '../contracts/types'
import { CaptureEmbers, EMBER_MS, MAX_EMBERS } from './CaptureEmbers'

vi.mock('react-leaflet', () => ({
  Polygon: ({ pathOptions, interactive }: { pathOptions: Record<string, unknown>; interactive?: boolean }) => (
    <div data-testid="ember-polygon" data-class={pathOptions.className as string} data-interactive={String(interactive)} />
  ),
  Marker: ({ position, interactive }: { position: [number, number]; interactive?: boolean }) => (
    <div data-testid="ember-sparks" data-position={JSON.stringify(position)} data-interactive={String(interactive)} />
  ),
}))

const [hexA, hexB, ...rest] = examples.hexes.cells

function owned(hex: string, guildId: string | null, ownerNick: string | null = null): TerritoryHex {
  return {
    hex,
    guild: guildId ? { id: guildId, name: guildId, color: '#e4572e' } : null,
    ownerNick,
    path: null,
    level: 0,
    defense: 50,
    damage: 0,
    shieldUntil: null,
  }
}

describe('CaptureEmbers', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('does not burn anything on the first territory state', () => {
    render(<CaptureEmbers territory={[owned(hexA, 'g1'), owned(hexB, 'g2')]} />)
    expect(screen.queryByTestId('ember-polygon')).not.toBeInTheDocument()
    expect(screen.queryByTestId('ember-sparks')).not.toBeInTheDocument()
  })

  it('burns a hex whose guild changed and a newly owned hex, not an unchanged one', () => {
    const { rerender } = render(<CaptureEmbers territory={[owned(hexA, 'g1'), owned(hexB, 'g2')]} />)
    const third = rest[0]

    rerender(<CaptureEmbers territory={[owned(hexA, 'g1'), owned(hexB, 'g1'), owned(third, null, 'Ada')]} />)

    const polygons = screen.getAllByTestId('ember-polygon')
    expect(polygons).toHaveLength(2)
    polygons.forEach((polygon) => {
      expect(polygon).toHaveAttribute('data-class', 'hex-ember')
      expect(polygon).toHaveAttribute('data-interactive', 'false')
    })
    expect(screen.getAllByTestId('ember-sparks')).toHaveLength(2)
  })

  it('burns a hex taken by another player of no guild (owner nick changed)', () => {
    const { rerender } = render(<CaptureEmbers territory={[owned(hexA, null, 'Ada')]} />)
    rerender(<CaptureEmbers territory={[owned(hexA, null, 'Bob')]} />)
    expect(screen.getAllByTestId('ember-polygon')).toHaveLength(1)
  })

  it('does not burn when only defense or damage changes', () => {
    const before = owned(hexA, 'g1')
    const { rerender } = render(<CaptureEmbers territory={[before]} />)
    rerender(<CaptureEmbers territory={[{ ...before, damage: 30, defense: 80 }]} />)
    expect(screen.queryByTestId('ember-polygon')).not.toBeInTheDocument()
  })

  it(`dies out after ${EMBER_MS} ms`, () => {
    const { rerender } = render(<CaptureEmbers territory={[]} />)
    rerender(<CaptureEmbers territory={[owned(hexA, 'g1')]} />)
    expect(screen.getAllByTestId('ember-polygon')).toHaveLength(1)

    act(() => {
      vi.advanceTimersByTime(EMBER_MS - 1)
    })
    expect(screen.getAllByTestId('ember-polygon')).toHaveLength(1)
    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(screen.queryByTestId('ember-polygon')).not.toBeInTheDocument()
    expect(screen.queryByTestId('ember-sparks')).not.toBeInTheDocument()
  })

  it(`burns at most ${MAX_EMBERS} hexes at once`, () => {
    const cells = gridDisk(hexA, 2).slice(0, MAX_EMBERS + 3)
    expect(cells).toHaveLength(MAX_EMBERS + 3)
    const { rerender } = render(<CaptureEmbers territory={[]} />)
    rerender(<CaptureEmbers territory={cells.map((hex) => owned(hex, 'g1'))} />)
    expect(screen.getAllByTestId('ember-polygon')).toHaveLength(MAX_EMBERS)
  })
})
