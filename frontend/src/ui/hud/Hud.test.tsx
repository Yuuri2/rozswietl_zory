import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { me, ownedHex } from '../../test/fixtures'
import t from '../../texts/pl'
import { Hud } from './Hud'

describe('Hud', () => {
  it('pokazuje „Heksy 2 / 5”', () => {
    render(<Hud me={me({ hexes: [ownedHex({ hex: 'a' }), ownedHex({ hex: 'b' })] })} />)
    expect(screen.getByText('Heksy 2 / 5')).toBeInTheDocument()
  })

  it('pokazuje saldo i sumę', () => {
    render(<Hud me={me({ balance: 120, total: 340 })} />)
    expect(screen.getByTestId('hud-balance')).toHaveTextContent('120 pkt')
    expect(screen.getByTestId('hud-total')).toHaveTextContent('340 pkt')
  })

  it('gildia: nazwa albo „Bez gildii”', () => {
    const { rerender } = render(<Hud me={me()} />)
    expect(screen.getByText(t.hud.noGuild)).toBeInTheDocument()
    rerender(<Hud me={me({ guild: { id: 'g', name: 'Żarki', color: '#e4572e' } })} />)
    expect(screen.getByText('Żarki')).toBeInTheDocument()
  })
})
