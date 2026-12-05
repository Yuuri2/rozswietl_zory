import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { examples } from '../contracts/examples'
import { useGps, useLocationControls } from './index'
import { LocationProvider } from './LocationProvider'
import { useVisits } from '../state/visits'
import { api } from '../api'
import { LocationControls } from '../ui/location/LocationControls'
import t from '../texts/pl'

vi.mock('../api', () => ({
  api: {
    getHexes: vi.fn(),
    visit: vi.fn().mockResolvedValue(examples.visit),
  },
}))

function LocationHarness() {
  const gps = useGps()
  const controls = useLocationControls()
  const visits = useVisits(gps.reading)
  return (
    <>
      <LocationControls />
      <output data-testid="location-state">
        {JSON.stringify({ status: gps.status, mode: controls.mode, reading: gps.reading })}
      </output>
      <output data-testid="visit-state">{visits.currentHex ?? ''}</output>
    </>
  )
}

function readLocation() {
  return JSON.parse(screen.getByTestId('location-state').textContent ?? '{}') as {
    status: string
    mode: string
    reading: { lat: number; lng: number; accuracy: number; timestamp: number } | null
  }
}

describe('LocationProvider demo and source switching', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(api.getHexes).mockResolvedValue(examples.hexes)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('uses the ordinary GPS source with demo disabled and does not render demo controls', async () => {
    const geolocation = { watchPosition: vi.fn(() => 41), clearWatch: vi.fn() }
    Object.defineProperty(navigator, 'geolocation', { configurable: true, value: geolocation })
    const { unmount } = render(
      <LocationProvider demoEnabled={false}>
        <LocationHarness />
      </LocationProvider>,
    )

    await waitFor(() => expect(geolocation.watchPosition).toHaveBeenCalledOnce())
    expect(geolocation.watchPosition).toHaveBeenCalledWith(
      expect.any(Function),
      expect.any(Function),
      expect.objectContaining({ enableHighAccuracy: true }),
    )
    expect(screen.queryByLabelText(t.demoLocation.panelLabel)).not.toBeInTheDocument()
    expect(readLocation()).toMatchObject({ mode: 'gps', status: 'pending', reading: null })
    unmount()
    expect(geolocation.clearWatch).toHaveBeenCalledWith(41)
  })

  it('starts in simulation without geolocation or Wake Lock, then cleans up each GPS source switch', async () => {
    const geolocation = { watchPosition: vi.fn(() => 12), clearWatch: vi.fn() }
    const wakeLockRequest = vi.fn()
    Object.defineProperty(navigator, 'geolocation', { configurable: true, value: geolocation })
    Object.defineProperty(navigator, 'wakeLock', {
      configurable: true,
      value: { request: wakeLockRequest },
    })
    const { unmount } = render(
      <LocationProvider demoEnabled>
        <LocationHarness />
      </LocationProvider>,
    )

    await waitFor(() => expect(readLocation().reading).not.toBeNull())
    expect(readLocation()).toMatchObject({ mode: 'simulation', status: 'granted' })
    expect(api.getHexes).toHaveBeenCalledOnce()
    expect(geolocation.watchPosition).not.toHaveBeenCalled()
    expect(wakeLockRequest).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: t.demoLocation.gps }))
    await waitFor(() => expect(geolocation.watchPosition).toHaveBeenCalledOnce())
    expect(readLocation().mode).toBe('gps')

    fireEvent.click(screen.getByRole('button', { name: t.demoLocation.simulation }))
    await waitFor(() => expect(readLocation().mode).toBe('simulation'))
    expect(geolocation.clearWatch).toHaveBeenCalledWith(12)
    expect(wakeLockRequest).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: t.demoLocation.gps }))
    await waitFor(() => expect(geolocation.watchPosition).toHaveBeenCalledTimes(2))
    unmount()
    expect(geolocation.clearWatch).toHaveBeenCalledTimes(2)
  })

  it('sends a simulated reading through the normal visit request without coordinates', async () => {
    render(
      <LocationProvider demoEnabled>
        <LocationHarness />
      </LocationProvider>,
    )

    await waitFor(() => expect(api.visit).toHaveBeenCalledOnce())
    expect(api.visit).toHaveBeenCalledWith(expect.any(String), 5)
    expect(vi.mocked(api.visit).mock.calls[0]).toHaveLength(2)
    await waitFor(() => expect(screen.getByTestId('visit-state').textContent).not.toBe(''))
  })

  it('lets controls switch sources and adjust speed without consuming their arrow keys', async () => {
    const geolocation = { watchPosition: vi.fn(() => 8), clearWatch: vi.fn() }
    Object.defineProperty(navigator, 'geolocation', { configurable: true, value: geolocation })
    const { unmount } = render(
      <LocationProvider demoEnabled>
        <LocationHarness />
      </LocationProvider>,
    )
    await waitFor(() => expect(readLocation().reading).not.toBeNull())

    const slider = screen.getByRole('slider', { name: /Prędkość/ })
    expect(slider).toHaveAttribute('min', '1')
    expect(slider).toHaveAttribute('max', '100')
    expect(slider).toHaveValue('100')
    fireEvent.change(slider, { target: { value: '12' } })
    expect(slider).toHaveValue('12')
    const inputArrow = new KeyboardEvent('keydown', { code: 'ArrowRight', bubbles: true, cancelable: true })
    slider.dispatchEvent(inputArrow)
    expect(inputArrow.defaultPrevented).toBe(false)

    fireEvent.click(screen.getByRole('button', { name: t.demoLocation.gps }))
    await waitFor(() => expect(readLocation().mode).toBe('gps'))
    expect(slider).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: t.demoLocation.simulation }))
    await waitFor(() => expect(readLocation().mode).toBe('simulation'))
    expect(slider).toBeEnabled()
    unmount()
  })
})
