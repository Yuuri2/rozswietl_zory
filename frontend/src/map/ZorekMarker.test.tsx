import { fireEvent, render, screen } from '@testing-library/react'
import type { DivIcon } from 'leaflet'
import { vi } from 'vitest'
import { examples } from '../contracts/examples'
import type { Me } from '../contracts/types'
import { zorekIcon, ZorekMarkers, zorekState } from './ZorekMarker'

vi.mock('react-leaflet', () => ({
  Marker: ({ position, icon, eventHandlers, children }: {
    position: [number, number]
    icon: DivIcon
    eventHandlers: { click(): void }
    children: React.ReactNode
  }) => (
    <button
      type="button"
      data-testid="zorek-marker"
      data-position={JSON.stringify(position)}
      data-class={icon.options.className}
      onClick={eventHandlers.click}
    >
      {children}
    </button>
  ),
  Tooltip: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
}))

const [z1, z2] = examples.zorki
const now = Date.parse('2026-12-05T12:00:00Z')

function me(overrides: Partial<Me>): Me {
  return { ...examples.me, collection: {}, cooldowns: {}, ...overrides }
}

describe('zorekState', () => {
  it('is cooldown while the next collection is in the future, ready otherwise', () => {
    expect(zorekState(z1, null, now)).toBe('ready')
    expect(zorekState(z1, me({ cooldowns: { [z1.id]: '2026-12-05T13:40:00Z' } }), now)).toBe('cooldown')
    expect(zorekState(z1, me({ cooldowns: { [z1.id]: '2026-12-05T11:59:59Z' } }), now)).toBe('ready')
    expect(zorekState(z2, me({ cooldowns: { [z1.id]: '2026-12-05T13:40:00Z' } }), now)).toBe('ready')
  })
})

describe('zorekIcon', () => {
  it('dims an undiscovered Żorek without a badge, whatever its cooldown state', () => {
    const undiscovered = zorekIcon('ready', false)
    expect(undiscovered.options.className).toBe('zorek-icon zorek-icon--undiscovered')
    expect(undiscovered.options.html).toContain('zorek-flame')
    expect(undiscovered.options.html).not.toContain('zorek-badge')
    expect(undiscovered.options.iconSize).toEqual([36, 44])
    expect(zorekIcon('cooldown', false)).toBe(undiscovered)
  })

  it('shows a discovered Żorek in colour with the green badge, flickering only when ready', () => {
    const ready = zorekIcon('ready', true)
    expect(ready.options.className).toBe('zorek-icon zorek-icon--owned zorek-icon--ready')
    expect(ready.options.html).toContain('zorek-badge')

    const cooling = zorekIcon('cooldown', true)
    expect(cooling.options.className).toBe('zorek-icon zorek-icon--owned zorek-icon--cooldown')
    expect(cooling.options.html).toContain('zorek-badge')

    expect(zorekIcon('ready', true)).toBe(ready)
  })
})

describe('ZorekMarkers', () => {
  it('renders one flame per Żorek at its position with the right state and selects its hex on click', () => {
    const onSelectHex = vi.fn()
    const player = me({
      collection: { [z1.id]: '2026-12-05T09:40:00Z' },
      cooldowns: { [z1.id]: '2026-12-05T13:40:00Z' },
    })

    render(<ZorekMarkers zorki={[z1, z2]} me={player} now={now} onSelectHex={onSelectHex} />)

    const [first, second] = screen.getAllByTestId('zorek-marker')
    expect(first).toHaveAttribute('data-position', JSON.stringify([z1.lat, z1.lng]))
    expect(first).toHaveAttribute('data-class', 'zorek-icon zorek-icon--owned zorek-icon--cooldown')
    expect(first).toHaveTextContent('Żorek odebrany')
    expect(second).toHaveAttribute('data-class', 'zorek-icon zorek-icon--undiscovered')
    expect(second).toHaveTextContent(z2.name)

    fireEvent.click(second)
    expect(onSelectHex).toHaveBeenCalledWith(z2.hex)
  })

  it('shows every Żorek as undiscovered without a player', () => {
    render(<ZorekMarkers zorki={[z1]} me={null} now={now} onSelectHex={vi.fn()} />)
    expect(screen.getByTestId('zorek-marker')).toHaveAttribute('data-class', 'zorek-icon zorek-icon--undiscovered')
  })
})
