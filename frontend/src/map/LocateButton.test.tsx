import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, vi } from 'vitest'
import { LOCATE_ZOOM, LocateButton } from './LocateButton'

const mapMock = vi.hoisted(() => ({
  flyTo: vi.fn(),
  getZoom: vi.fn(() => 14),
}))

vi.mock('react-leaflet', () => ({
  useMap: () => mapMock,
}))

const position = { lat: 50.043, lng: 18.705, accuracy: 10, timestamp: 0 }

describe('LocateButton', () => {
  afterEach(() => {
    vi.clearAllMocks()
  })

  it('is disabled without a location reading', () => {
    render(<LocateButton position={null} />)
    const button = screen.getByRole('button', { name: 'Brak lokalizacji' })
    expect(button).toBeDisabled()
    fireEvent.click(button)
    expect(mapMock.flyTo).not.toHaveBeenCalled()
  })

  it('flies to the player and zooms in slightly', () => {
    mapMock.getZoom.mockReturnValue(14)
    render(<LocateButton position={position} />)
    fireEvent.click(screen.getByRole('button', { name: 'Pokaż moją lokalizację' }))
    expect(LOCATE_ZOOM).toBe(16)
    expect(mapMock.flyTo).toHaveBeenCalledWith([50.043, 18.705], 16, { duration: 0.8 })
  })

  it('never zooms out when the map is already closer', () => {
    mapMock.getZoom.mockReturnValue(18)
    render(<LocateButton position={position} />)
    fireEvent.click(screen.getByRole('button', { name: 'Pokaż moją lokalizację' }))
    expect(mapMock.flyTo).toHaveBeenCalledWith([50.043, 18.705], 18, { duration: 0.8 })
  })
})
