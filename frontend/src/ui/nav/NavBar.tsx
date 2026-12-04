import t from '../../texts/pl'

export type View = 'map' | 'guild' | 'ranking' | 'collection'

export const VIEWS: View[] = ['map', 'guild', 'ranking', 'collection']

export interface NavBarProps {
  view: View
  onChange(view: View): void
}

export function NavBar({ view, onChange }: NavBarProps) {
  return (
    <nav className="navbar">
      {VIEWS.map((v) => (
        <button
          key={v}
          type="button"
          aria-current={v === view ? 'page' : undefined}
          onClick={() => onChange(v)}
        >
          {t.nav[v]}
        </button>
      ))}
    </nav>
  )
}
