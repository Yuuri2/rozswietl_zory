import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { Zorek } from '../../contracts/types'
import { me } from '../../test/fixtures'
import t from '../../texts/pl'
import { CollectionView } from './CollectionView'

const zorki: Zorek[] = Array.from({ length: 32 }, (_, i) => ({
  id: `z${i + 1}`,
  nr: i + 1,
  name: `Żorek ${i + 1}`,
  lat: 50.04,
  lng: 18.7,
  hex: `hex${i + 1}`,
  description: `Opis ${i + 1}`,
  funFact: `Ciekawostka ${i + 1}`,
  photo: i === 0 ? '/photos/z1.jpg' : null,
})).reverse()

describe('CollectionView (R19)', () => {
  const collected = { z1: '2026-12-04T10:00:00Z', z5: '2026-12-03T09:00:00Z' }

  it('2 odebrane → „2 / 32” i 30 sylwetek', () => {
    render(<CollectionView zorki={zorki} me={me({ collection: collected })} />)
    expect(screen.getByTestId('collection-counter')).toHaveTextContent('2 / 32')
    expect(screen.getAllByTestId('silhouette')).toHaveLength(30)
    expect(screen.getAllByTestId('card')).toHaveLength(2)
  })

  it('odebrana karta: zdjęcie lub placeholder, nazwa, opis, data', () => {
    render(<CollectionView zorki={zorki} me={me({ collection: collected })} />)
    expect(screen.getByRole('img', { name: 'Żorek 1' })).toHaveAttribute('src', '/photos/z1.jpg')
    expect(screen.getByText(t.collection.noPhoto)).toBeInTheDocument()
    expect(screen.getByText('#5 Żorek 5')).toBeInTheDocument()
    expect(screen.getByText('Opis 5')).toBeInTheDocument()
    expect(screen.getByText('Odebrany 3 grudnia 2026')).toBeInTheDocument()
  })

  it('sylwetka nie zdradza nazwy ani opisu', () => {
    render(<CollectionView zorki={zorki} me={me({ collection: collected })} />)
    expect(screen.queryByText('#2 Żorek 2')).not.toBeInTheDocument()
    expect(screen.queryByText('Opis 2')).not.toBeInTheDocument()
  })

  it('karty po numerze', () => {
    render(<CollectionView zorki={zorki} me={me({ collection: collected })} />)
    const items = screen.getAllByRole('listitem')
    expect(items[0]).toHaveTextContent('#1')
    expect(items[31]).toHaveTextContent('#32')
  })

  it('dotknięcie karty pokazuje ciekawostkę', async () => {
    render(<CollectionView zorki={zorki} me={me({ collection: collected })} />)
    expect(screen.queryByText('Ciekawostka 5')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Żorek 5/ }))
    expect(screen.getByText('Ciekawostka 5')).toBeInTheDocument()
  })
})
