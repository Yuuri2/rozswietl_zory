import { act, render, screen } from '@testing-library/react'
import type { DivIcon } from 'leaflet'
import { afterEach, beforeEach, vi } from 'vitest'
import { ZOREK_COLLECTED_EVENT, type ZorekCollectedDetail } from '../api/events'
import { examples } from '../contracts/examples'
import { COLLECT_MS, CollectBurst } from './CollectBurst'

vi.mock('react-leaflet', () => ({
  Marker: ({ position, icon, interactive }: { position: [number, number]; icon: DivIcon; interactive?: boolean }) => (
    <div
      data-testid="collect-burst"
      data-position={JSON.stringify(position)}
      data-interactive={String(interactive)}
      dangerouslySetInnerHTML={{ __html: icon.options.html as string }}
    />
  ),
}))

const [z1, z2] = examples.zorki

function collected(detail: ZorekCollectedDetail) {
  act(() => {
    window.dispatchEvent(new CustomEvent(ZOREK_COLLECTED_EVENT, { detail }))
  })
}

describe('CollectBurst', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('shows nothing until a Żorek is collected', () => {
    render(<CollectBurst zorki={[z1, z2]} />)
    expect(screen.queryByTestId('collect-burst')).not.toBeInTheDocument()
  })

  it('shows the points at the collected Żorek, with a first-time note, and clears after the animation', () => {
    render(<CollectBurst zorki={[z1, z2]} />)

    collected({ zorekId: z2.id, points: 100, firstTime: true })

    const burst = screen.getByTestId('collect-burst')
    expect(burst).toHaveAttribute('data-position', JSON.stringify([z2.lat, z2.lng]))
    expect(burst).toHaveAttribute('data-interactive', 'false')
    expect(burst).toHaveTextContent('+100 pkt')
    expect(burst).toHaveTextContent('Nowy w kolekcji!')
    expect(burst.querySelectorAll('.collect-spark')).toHaveLength(10)

    act(() => vi.advanceTimersByTime(COLLECT_MS))
    expect(screen.queryByTestId('collect-burst')).not.toBeInTheDocument()
  })

  it('omits the first-time note on a repeated collection', () => {
    render(<CollectBurst zorki={[z1]} />)
    collected({ zorekId: z1.id, points: 30, firstTime: false })

    expect(screen.getByTestId('collect-burst')).toHaveTextContent('+30 pkt')
    expect(screen.getByTestId('collect-burst')).not.toHaveTextContent('Nowy w kolekcji!')
  })

  it('ignores a Żorek that is not on the map and stops listening after unmount', () => {
    const { unmount } = render(<CollectBurst zorki={[z1]} />)
    collected({ zorekId: 'missing', points: 30, firstTime: false })
    expect(screen.queryByTestId('collect-burst')).not.toBeInTheDocument()

    unmount()
    collected({ zorekId: z1.id, points: 30, firstTime: false })
    expect(vi.getTimerCount()).toBe(0)
  })
})
