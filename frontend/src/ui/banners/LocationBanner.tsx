import type { GpsStatus } from '../../contracts/types'
import t from '../../texts/pl'

export interface LocationBannerProps {
  status: GpsStatus
}

/** Baner trybu przeglądania przy braku zgody albo GPS (R21). Dla `granted` nic nie renderuje. */
export function LocationBanner({ status }: LocationBannerProps) {
  if (status === 'granted') return null
  if (status === 'pending') {
    return (
      <div className="banner banner-info" role="status">
        {t.location.pending}
      </div>
    )
  }
  const denied = status === 'denied'
  return (
    <div className="banner banner-warn" role="alert">
      <strong>{denied ? t.location.deniedTitle : t.location.unavailableTitle}</strong>
      <p>{denied ? t.location.deniedBody : t.location.unavailableBody}</p>
      <p>{t.location.howToTitle}</p>
      <ol>
        {t.location.howToSteps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <button type="button" onClick={() => window.location.reload()}>
        {t.location.reload}
      </button>
    </div>
  )
}
