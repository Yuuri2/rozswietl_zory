import { useEffect, useState, type FormEvent } from 'react'
import { CircleMarker, MapContainer, Polygon, TileLayer, Tooltip } from 'react-leaflet'
import { adminApi, api } from '../../api'
import { ApiError, type AdminEvent, type AdminEventRequest, type AdminEventStatus, type HexId } from '../../contracts/types'
import { hexToCenter, hexToPolygon } from '../../geo'
import { messageFor } from '../errors'
import { HexClickSelect } from '../../map/HexClickSelect'
import { MapBounds } from '../../map/MapBounds'

const warsawParts = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Warsaw',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

function formatWarsawDate(value: Date | string): string {
  const parts = Object.fromEntries(warsawParts.formatToParts(new Date(value)).map(({ type, value: part }) => [type, part]))
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`
}

function parseWarsawDate(value: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value)
  if (!match) return null
  const [, year, month, day, hour, minute] = match
  const target = Date.UTC(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute))
  const represented = Object.fromEntries(warsawParts.formatToParts(new Date(target)).map(({ type, value: part }) => [type, part]))
  const representedAsUtc = Date.UTC(
    Number(represented.year),
    Number(represented.month) - 1,
    Number(represented.day),
    Number(represented.hour),
    Number(represented.minute),
  )
  const instant = new Date(target - (representedAsUtc - target))
  if (formatWarsawDate(instant) !== value) return null
  return instant.toISOString()
}

function initialTimes(): { startsAt: string; endsAt: string } {
  const start = new Date(Date.now() + 6 * 60_000)
  start.setSeconds(0, 0)
  return {
    startsAt: formatWarsawDate(start),
    endsAt: formatWarsawDate(new Date(start.getTime() + 60 * 60_000)),
  }
}

function statusLabel(status: AdminEventStatus): string {
  return {
    SCHEDULED: 'Zaplanowane',
    ACTIVE: 'Aktywne',
    ENDED: 'Zakończone',
    CANCELLED: 'Anulowane',
  }[status]
}

function adminErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.status === 401) {
    return 'Sesja administratora wygasła lub dane logowania są nieprawidłowe.'
  }
  return messageFor(error)
}

export function AdminApp() {
  const [token, setToken] = useState<string | null>(null)

  if (!token) {
    return <AdminLogin onLogin={setToken} />
  }
  return <AdminPanel token={token} onLogout={() => setToken(null)} />
}

function AdminLogin({ onLogin }: { onLogin(token: string): void }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    setBusy(true)
    try {
      const session = await adminApi.login(username.trim(), password)
      onLogin(session.token)
    } catch (reason) {
      setError(adminErrorMessage(reason))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="admin-login">
      <a href="/">← Do gry</a>
      <h1>Panel administratora</h1>
      <p className="muted">Logowanie jest oddzielne od kont graczy.</p>
      <form onSubmit={submit}>
        <label htmlFor="admin-username">Nazwa użytkownika</label>
        <input
          id="admin-username"
          autoComplete="username"
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          required
        />
        <label htmlFor="admin-password">Hasło</label>
        <input
          id="admin-password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />
        {error && <p className="error" role="alert">{error}</p>}
        <button type="submit" disabled={busy}>{busy ? 'Logowanie…' : 'Zaloguj'}</button>
      </form>
    </main>
  )
}

function AdminPanel({ token, onLogout }: { token: string; onLogout(): void }) {
  const [cells, setCells] = useState<HexId[]>([])
  const [events, setEvents] = useState<AdminEvent[]>([])
  const [selectedHex, setSelectedHex] = useState<HexId | null>(null)
  const [editing, setEditing] = useState<AdminEvent | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    Promise.all([api.getHexes(), adminApi.listEvents(token)])
      .then(([grid, loadedEvents]) => {
        if (!active) return
        setCells(grid.cells)
        setEvents(loadedEvents)
        setLoadError(null)
      })
      .catch((error: unknown) => {
        if (active) setLoadError(adminErrorMessage(error))
      })
    return () => {
      active = false
    }
  }, [token, refreshKey])

  async function logout() {
    try {
      await adminApi.logout(token)
      onLogout()
    } catch (error) {
      setActionError(`Wylogowanie nie powiodło się: ${adminErrorMessage(error)}`)
    }
  }

  async function cancelEvent(event: AdminEvent) {
    if (!window.confirm(`Anulować wydarzenie „${event.title}”?`)) return
    setActionError(null)
    try {
      await adminApi.cancelEvent(token, event.id)
      setRefreshKey((key) => key + 1)
    } catch (error) {
      setActionError(adminErrorMessage(error))
    }
  }

  return (
    <main className="admin-page">
      <header className="admin-header">
        <div>
          <a href="/">← Do gry</a>
          <h1>Wydarzenia</h1>
        </div>
        <button className="secondary" type="button" onClick={logout}>Wyloguj</button>
      </header>
      {loadError && <p className="error" role="alert">{loadError}</p>}
      {actionError && <p className="error" role="alert">{actionError}</p>}
      <div className="admin-layout">
        <section className="admin-map-wrap" aria-label="Wybór heksa wydarzenia">
          <AdminMap cells={cells} events={events} selectedHex={selectedHex} onSelect={setSelectedHex} />
          <p className="muted">Kliknij heks na mapie, aby wybrać lokalizację wydarzenia.</p>
          {selectedHex && <p>Wybrany heks: <strong>{selectedHex}</strong></p>}
        </section>
        <section className="admin-form-wrap">
          <AdminEventForm
            key={editing?.id ?? 'new'}
            token={token}
            selectedHex={selectedHex}
            editing={editing}
            onSaved={() => {
              setEditing(null)
              setRefreshKey((key) => key + 1)
            }}
            onCancelEdit={() => setEditing(null)}
          />
        </section>
        <section className="admin-events">
          <div className="admin-list-heading">
            <h2>Wszystkie wydarzenia</h2>
            <button type="button" className="secondary" onClick={() => setRefreshKey((key) => key + 1)}>
              Odśwież
            </button>
          </div>
          {events.length === 0 && !loadError && <p className="muted">Brak wydarzeń.</p>}
          <ul className="admin-event-list">
            {events.map((event) => (
              <li key={event.id}>
                <div>
                  <strong>{event.title}</strong>
                  <span className={`admin-status admin-status--${event.status.toLowerCase()}`}>
                    {statusLabel(event.status)}
                  </span>
                  <p>{event.hex} · {event.rewardPoints} pkt</p>
                  <p>{event.description}</p>
                  <small>{formatWarsawDate(event.startsAt)} – {formatWarsawDate(event.endsAt)} (Europe/Warsaw)</small>
                </div>
                <div className="admin-event-actions">
                  <button type="button" className="secondary" onClick={() => setSelectedHex(event.hex)}>Mapa</button>
                  {event.status === 'SCHEDULED' && (
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => {
                        setEditing(event)
                        setSelectedHex(event.hex)
                        setActionError(null)
                      }}
                    >
                      Edytuj
                    </button>
                  )}
                  {event.status === 'SCHEDULED' || event.status === 'ACTIVE' ? (
                    <button type="button" className="danger" onClick={() => void cancelEvent(event)}>Anuluj</button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  )
}

function AdminMap({
  cells,
  events,
  selectedHex,
  onSelect,
}: {
  cells: HexId[]
  events: AdminEvent[]
  selectedHex: HexId | null
  onSelect(hex: HexId): void
}) {
  return (
    <div className="admin-map">
      <MapContainer center={[50.044, 18.692]} zoom={14} minZoom={12} maxBoundsViscosity={1} scrollWheelZoom>
        <MapBounds cells={cells} />
        <HexClickSelect cells={cells} onSelectHex={onSelect} />
        <TileLayer
          attribution="© OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {cells.map((hex) => (
          <Polygon
            key={hex}
            positions={hexToPolygon(hex)}
            pathOptions={{
              color: hex === selectedHex ? '#ffb020' : '#596080',
              fillColor: hex === selectedHex ? '#ffb020' : '#263054',
              fillOpacity: hex === selectedHex ? 0.35 : 0.06,
              weight: hex === selectedHex ? 3 : 1,
            }}
            eventHandlers={{ click: () => onSelect(hex) }}
          />
        ))}
        {events.filter((event) => event.status !== 'CANCELLED').map((event) => (
          <CircleMarker
            key={event.id}
            center={hexToCenter(event.hex)}
            radius={8}
            bubblingMouseEvents={false}
            pathOptions={{
              color: '#fff',
              fillColor: event.status === 'ACTIVE' ? '#3ecf8e' : '#e4572e',
              fillOpacity: 0.95,
            }}
            eventHandlers={{ click: () => onSelect(event.hex) }}
          >
            <Tooltip>{event.title} · {statusLabel(event.status)}</Tooltip>
          </CircleMarker>
        ))}
      </MapContainer>
    </div>
  )
}

function AdminEventForm({
  token,
  selectedHex,
  editing,
  onSaved,
  onCancelEdit,
}: {
  token: string
  selectedHex: HexId | null
  editing: AdminEvent | null
  onSaved(): void
  onCancelEdit(): void
}) {
  const [title, setTitle] = useState(() => editing?.title ?? '')
  const [description, setDescription] = useState(() => editing?.description ?? '')
  const [rewardPoints, setRewardPoints] = useState(() => String(editing?.rewardPoints ?? 20))
  const [times, setTimes] = useState(() => editing
    ? { startsAt: formatWarsawDate(editing.startsAt), endsAt: formatWarsawDate(editing.endsAt) }
    : initialTimes())
  const [startNow, setStartNow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    if (!selectedHex) {
      setError('Wybierz heks na mapie.')
      return
    }
    const startsAt = startNow ? new Date().toISOString() : parseWarsawDate(times.startsAt)
    const endsAt = parseWarsawDate(times.endsAt)
    const reward = Number(rewardPoints)
    if (!startsAt || !endsAt) {
      setError('Podany czas nie istnieje w strefie Europe/Warsaw (np. podczas zmiany czasu).')
      return
    }
    if (Date.parse(endsAt) <= Date.parse(startsAt)) {
      setError('Koniec wydarzenia musi być późniejszy niż początek.')
      return
    }
    if (!startNow && Date.parse(startsAt) < Date.now() - 30_000) {
      setError('Początek wydarzenia nie może być w przeszłości.')
      return
    }
    if (!/^\d+(?:\.\d{1,2})?$/.test(rewardPoints) || !Number.isFinite(reward) || reward < 0) {
      setError('Nagroda musi być nieujemną liczbą z maksymalnie dwoma miejscami po przecinku.')
      return
    }
    const request: AdminEventRequest = {
      hex: selectedHex,
      title: title.trim(),
      description: description.trim(),
      rewardPoints: reward,
      startsAt,
      endsAt,
    }
    setBusy(true)
    try {
      if (editing) await adminApi.updateEvent(token, editing.id, request)
      else await adminApi.createEvent(token, request)
      onSaved()
    } catch (reason) {
      setError(adminErrorMessage(reason))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="admin-event-form" onSubmit={submit}>
      <h2>{editing ? 'Edytuj wydarzenie' : 'Dodaj wydarzenie'}</h2>
      <p className="muted">Nagroda jest przyznawana raz każdemu graczowi za pierwszą poprawną wizytę podczas wydarzenia.</p>
      <label htmlFor="event-title">Tytuł</label>
      <input id="event-title" value={title} maxLength={80} onChange={(event) => setTitle(event.target.value)} required />
      <label htmlFor="event-description">Opis</label>
      <textarea
        id="event-description"
        value={description}
        maxLength={500}
        rows={3}
        onChange={(event) => setDescription(event.target.value)}
        required
      />
      <label htmlFor="event-reward">Nagroda punktowa</label>
      <input
        id="event-reward"
        type="number"
        min="0"
        max="999999999999.99"
        step="0.01"
        value={rewardPoints}
        onChange={(event) => setRewardPoints(event.target.value)}
        required
      />
      <div className="admin-time-label">
        <label htmlFor="event-start">Początek (Europe/Warsaw)</label>
        <button
          type="button"
          className="secondary"
          onClick={() => {
            setStartNow(true)
            setTimes((current) => ({ ...current, startsAt: formatWarsawDate(new Date()) }))
          }}
        >
          Teraz
        </button>
      </div>
      <input
        id="event-start"
        type="datetime-local"
        step="60"
        value={times.startsAt}
        onChange={(event) => {
          setStartNow(false)
          setTimes((current) => ({ ...current, startsAt: event.target.value }))
        }}
        required
      />
      <label htmlFor="event-end">Koniec (Europe/Warsaw)</label>
      <input
        id="event-end"
        type="datetime-local"
        step="60"
        value={times.endsAt}
        onChange={(event) => setTimes((current) => ({ ...current, endsAt: event.target.value }))}
        required
      />
      {error && <p className="error" role="alert">{error}</p>}
      <div className="admin-form-actions">
        <button type="submit" disabled={busy}>{busy ? 'Zapisywanie…' : editing ? 'Zapisz zmiany' : 'Utwórz wydarzenie'}</button>
        {editing && <button type="button" className="secondary" onClick={onCancelEdit}>Anuluj edycję</button>}
      </div>
    </form>
  )
}
