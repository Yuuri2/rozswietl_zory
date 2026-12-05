import { useLocationControls } from '../../gps'
import t from '../../texts/pl'

export function LocationControls() {
  const location = useLocationControls()
  if (!location.demoEnabled) return null

  const simulationActive = location.mode === 'simulation'
  return (
    <section className="demo-location" aria-label={t.demoLocation.panelLabel}>
      <div className="demo-location__status" role="status" aria-live="polite">
        {simulationActive
          ? location.status === 'pending' ? t.demoLocation.loadingGrid : t.demoLocation.simulationActive
          : t.demoLocation.gpsActive}
      </div>
      <div className="demo-location__sources" role="group" aria-label={t.demoLocation.sourceLabel}>
        <button
          type="button"
          className={simulationActive ? '' : 'secondary'}
          aria-pressed={simulationActive}
          onClick={() => location.setMode('simulation')}
        >
          {t.demoLocation.simulation}
        </button>
        <button
          type="button"
          className={simulationActive ? 'secondary' : ''}
          aria-pressed={!simulationActive}
          onClick={() => location.setMode('gps')}
        >
          {t.demoLocation.gps}
        </button>
      </div>
      <label htmlFor="demo-location-speed">
        {t.demoLocation.speedLabel}
        <output htmlFor="demo-location-speed">{t.demoLocation.speedValue(location.speedKmh)}</output>
      </label>
      <input
        id="demo-location-speed"
        type="range"
        min={1}
        max={100}
        step={1}
        value={location.speedKmh}
        disabled={!simulationActive}
        onChange={(event) => location.setSpeedKmh(Number(event.currentTarget.value))}
      />
      {simulationActive && <p className="demo-location__help">{t.demoLocation.keyboardHelp}</p>}
      {simulationActive && location.gridError && (
        <p className="demo-location__error" role="alert">{t.demoLocation.gridError}</p>
      )}
    </section>
  )
}
