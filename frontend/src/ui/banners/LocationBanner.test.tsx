import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import t from '../../texts/pl'
import { LocationBanner } from './LocationBanner'

describe('LocationBanner (R21)', () => {
  it('denied → baner z instrukcją', () => {
    render(<LocationBanner status="denied" />)
    const banner = screen.getByRole('alert')
    expect(banner).toHaveTextContent(t.location.deniedTitle)
    expect(banner).toHaveTextContent(t.location.howToTitle)
    expect(screen.getAllByRole('listitem')).toHaveLength(t.location.howToSteps.length)
  })

  it('unavailable → baner z instrukcją', () => {
    render(<LocationBanner status="unavailable" />)
    expect(screen.getByRole('alert')).toHaveTextContent(t.location.unavailableTitle)
  })

  it('granted → brak banera', () => {
    const { container } = render(<LocationBanner status="granted" />)
    expect(container).toBeEmptyDOMElement()
  })
})
