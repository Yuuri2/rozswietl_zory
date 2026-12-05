import { act, render, renderHook, screen } from '@testing-library/react'
import { gridDisk } from 'h3-js'
import { afterEach, beforeEach, vi } from 'vitest'
import type { HexId } from '../contracts/types'
import { FogReveal, MAX_REVEALS, REVEAL_MS, REVEAL_STEP_MS, useFogReveals } from './FogReveal'

vi.mock('react-leaflet', () => ({
  Polygon: ({ pathOptions, interactive }: { pathOptions: Record<string, unknown>; interactive?: boolean }) => (
    <div data-testid="reveal-polygon" data-class={pathOptions.className as string} data-interactive={String(interactive)} />
  ),
}))

const center = '891e059b047ffff'
const [, ...ring] = gridDisk(center, 1)
const far = gridDisk(center, 2).find((hex) => hex !== center && !ring.includes(hex))!

describe('useFogReveals', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('does not animate the first fog state, even when the grid loads after an empty start', () => {
    const { result, rerender } = renderHook(({ fog }) => useFogReveals(fog, null), {
      initialProps: { fog: [] as HexId[] },
    })
    rerender({ fog: [center, ...ring] })
    expect(result.current).toEqual([])
  })

  it('animates hexes that left the fog, cascading by distance from the player', () => {
    const { result, rerender } = renderHook(({ fog, from }) => useFogReveals(fog, from), {
      initialProps: { fog: [center, ring[0], far] as HexId[], from: center as HexId | null },
    })

    rerender({ fog: [], from: center })

    expect(result.current.map(({ hex, delay }) => ({ hex, delay }))).toEqual([
      { hex: center, delay: 0 },
      { hex: ring[0], delay: REVEAL_STEP_MS },
      { hex: far, delay: 2 * REVEAL_STEP_MS },
    ])
  })

  it('does not animate hexes going back into the fog and clears after the animation', () => {
    const { result, rerender } = renderHook(({ fog }) => useFogReveals(fog, null), {
      initialProps: { fog: [ring[0]] as HexId[] },
    })

    rerender({ fog: [ring[0], ring[1]] })
    expect(result.current).toEqual([])

    rerender({ fog: [ring[1]] })
    expect(result.current.map((r) => r.hex)).toEqual([ring[0]])
    expect(result.current[0].delay).toBe(0)

    act(() => vi.advanceTimersByTime(REVEAL_MS + 3 * REVEAL_STEP_MS))
    expect(result.current).toEqual([])
  })

  it('caps simultaneous reveals', () => {
    const many = gridDisk(center, 3)
    expect(many.length).toBeGreaterThan(MAX_REVEALS)
    const { result, rerender } = renderHook(({ fog }) => useFogReveals(fog, center), {
      initialProps: { fog: many },
    })
    rerender({ fog: [] })
    expect(result.current).toHaveLength(MAX_REVEALS)
  })
})

describe('FogReveal', () => {
  it('draws a light and a lifting fog for each revealed hex, non-interactive, with the cascade class', () => {
    vi.useFakeTimers()
    const { rerender } = render(<FogReveal fogHexes={[center, ring[0]]} from={center} />)
    expect(screen.queryByTestId('reveal-polygon')).not.toBeInTheDocument()

    rerender(<FogReveal fogHexes={[]} from={center} />)

    const classes = screen.getAllByTestId('reveal-polygon').map((el) => el.getAttribute('data-class'))
    expect(classes).toEqual([
      'hex-reveal-glow reveal-delay-0',
      'hex-reveal-glow reveal-delay-1',
      'fog-lift reveal-delay-0',
      'fog-lift reveal-delay-1',
    ])
    for (const el of screen.getAllByTestId('reveal-polygon')) {
      expect(el).toHaveAttribute('data-interactive', 'false')
    }
    vi.useRealTimers()
  })
})
