import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { examples } from '../../contracts/examples'
import { AdminApp } from './AdminApp'

const mocks = vi.hoisted(() => ({
  login: vi.fn(),
  logout: vi.fn(),
  listEvents: vi.fn(),
  createEvent: vi.fn(),
  updateEvent: vi.fn(),
  cancelEvent: vi.fn(),
  getHexes: vi.fn(),
}))

vi.mock('../../api', () => ({
  adminApi: {
    login: mocks.login,
    logout: mocks.logout,
    listEvents: mocks.listEvents,
    createEvent: mocks.createEvent,
    updateEvent: mocks.updateEvent,
    cancelEvent: mocks.cancelEvent,
  },
  api: { getHexes: mocks.getHexes },
}))

vi.mock('react-leaflet', () => ({
  MapContainer: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  TileLayer: () => <div />,
  Polygon: ({ eventHandlers }: { eventHandlers?: { click?: () => void } }) => (
    <button type="button" data-testid="admin-hex" onClick={eventHandlers?.click}>Hex map</button>
  ),
  CircleMarker: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  Tooltip: ({ children }: { children: ReactNode }) => <span>{children}</span>,
}))

vi.mock('../../map/HexClickSelect', () => ({ HexClickSelect: () => null }))
vi.mock('../../map/MapBounds', () => ({ MapBounds: () => null }))

describe('AdminApp', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.login.mockResolvedValue(examples.adminSession)
    mocks.logout.mockResolvedValue(undefined)
    mocks.listEvents.mockResolvedValue([])
    mocks.createEvent.mockResolvedValue(examples.adminEvent)
    mocks.updateEvent.mockResolvedValue(examples.adminEvent)
    mocks.cancelEvent.mockResolvedValue(examples.adminEvent)
    mocks.getHexes.mockResolvedValue({ resolution: 9, cells: [examples.adminEvent.hex] })
    vi.stubGlobal('confirm', vi.fn(() => true))
  })

  it('creates an event on the clicked hex and converts Warsaw local time to UTC', async () => {
    render(<AdminApp />)
    fireEvent.change(screen.getByLabelText('Nazwa użytkownika'), { target: { value: 'admin' } })
    fireEvent.change(screen.getByLabelText('Hasło'), { target: { value: 'admin-password' } })
    fireEvent.click(screen.getByRole('button', { name: 'Zaloguj' }))

    await waitFor(() => expect(mocks.listEvents).toHaveBeenCalledWith(examples.adminSession.token))
    fireEvent.click(await screen.findByTestId('admin-hex'))
    expect(screen.getByText(examples.adminEvent.hex)).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Tytuł'), { target: { value: 'Zimowe spotkanie' } })
    fireEvent.change(screen.getByLabelText('Opis'), { target: { value: 'Opis wydarzenia' } })
    fireEvent.change(screen.getByLabelText('Nagroda punktowa'), { target: { value: '45.5' } })
    fireEvent.change(screen.getByLabelText('Początek (Europe/Warsaw)'), {
      target: { value: '2027-01-15T12:30' },
    })
    fireEvent.change(screen.getByLabelText('Koniec (Europe/Warsaw)'), {
      target: { value: '2027-01-15T14:30' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Utwórz wydarzenie' }))

    await waitFor(() => expect(mocks.createEvent).toHaveBeenCalledWith(examples.adminSession.token, {
      hex: examples.adminEvent.hex,
      title: 'Zimowe spotkanie',
      description: 'Opis wydarzenia',
      rewardPoints: 45.5,
      startsAt: '2027-01-15T11:30:00.000Z',
      endsAt: '2027-01-15T13:30:00.000Z',
    }))
  })

  it('rejects a nonexistent Warsaw daylight-saving time without calling the API', async () => {
    render(<AdminApp />)
    fireEvent.change(screen.getByLabelText('Nazwa użytkownika'), { target: { value: 'admin' } })
    fireEvent.change(screen.getByLabelText('Hasło'), { target: { value: 'admin-password' } })
    fireEvent.click(screen.getByRole('button', { name: 'Zaloguj' }))
    await waitFor(() => expect(mocks.listEvents).toHaveBeenCalled())

    fireEvent.click(await screen.findByTestId('admin-hex'))
    fireEvent.change(screen.getByLabelText('Tytuł'), { target: { value: 'Wydarzenie' } })
    fireEvent.change(screen.getByLabelText('Opis'), { target: { value: 'Opis' } })
    fireEvent.change(screen.getByLabelText('Początek (Europe/Warsaw)'), {
      target: { value: '2027-03-28T02:30' },
    })
    fireEvent.change(screen.getByLabelText('Koniec (Europe/Warsaw)'), {
      target: { value: '2027-03-28T03:30' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Utwórz wydarzenie' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Podany czas nie istnieje w strefie Europe/Warsaw',
    )
    expect(mocks.createEvent).not.toHaveBeenCalled()
  })

  it('shows event times in Europe/Warsaw and allows cancelling a scheduled event', async () => {
    mocks.listEvents.mockResolvedValue([examples.adminEvent])
    render(<AdminApp />)
    fireEvent.change(screen.getByLabelText('Nazwa użytkownika'), { target: { value: 'admin' } })
    fireEvent.change(screen.getByLabelText('Hasło'), { target: { value: 'admin-password' } })
    fireEvent.click(screen.getByRole('button', { name: 'Zaloguj' }))

    expect(await screen.findByText('2026-12-05T16:00 – 2026-12-05T17:30 (Europe/Warsaw)'))
      .toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Anuluj' }))
    await waitFor(() => expect(mocks.cancelEvent).toHaveBeenCalledWith(
      examples.adminSession.token,
      examples.adminEvent.id,
    ))
  })
})
