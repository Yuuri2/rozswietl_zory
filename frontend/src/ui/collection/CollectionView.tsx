import { useState } from 'react'
import type { Me, Zorek } from '../../contracts/types'
import t from '../../texts/pl'
import { RULES } from '../rules'

export interface CollectionViewProps {
  zorki: Zorek[]
  me: Me
}

const dateFmt = new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'long', year: 'numeric' })

/** Kolekcja (R19): 32 karty; odebrane z nazwą, opisem, zdjęciem i datą; reszta jako sylwetki. Licznik „X / 32”. */
export function CollectionView({ zorki, me }: CollectionViewProps) {
  const [open, setOpen] = useState<string | null>(null)
  const sorted = [...zorki].sort((a, b) => a.nr - b.nr)
  const count = sorted.filter((z) => me.collection[z.id]).length
  const max = zorki.length || RULES.zorekCount

  return (
    <section className="page">
      <h1>{t.collection.title}</h1>
      <p className="counter" data-testid="collection-counter">{t.collection.counter(count, max)}</p>
      <ul className="cards">
        {sorted.map((z) => {
          const at = me.collection[z.id]
          if (!at)
            return (
              <li key={z.id} className="card silhouette" data-testid="silhouette">
                <div className="card-img" aria-hidden="true">?</div>
                <span>#{z.nr} {t.collection.unknown}</span>
              </li>
            )
          const expanded = open === z.id
          return (
            <li key={z.id} className="card collected" data-testid="card">
              <button type="button" className="card-btn" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : z.id)}>
                {z.photo ? (
                  <img className="card-img" src={z.photo} alt={z.name} loading="lazy" />
                ) : (
                  <div className="card-img placeholder">{t.collection.noPhoto}</div>
                )}
                <strong>#{z.nr} {z.name}</strong>
                <small>{t.collection.collectedAt(dateFmt.format(new Date(at)))}</small>
                <span className="card-desc">{z.description}</span>
              </button>
              {expanded && z.funFact && (
                <p className="card-details">
                  <strong>{t.collection.funFact}:</strong> {z.funFact}
                </p>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
