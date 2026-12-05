import { actions } from './api'
import type { Session } from './contracts/game'
import { LocationProvider } from './gps'
import { GameMap } from './map/GameMap'
import { useGame } from './state/game'
import { useSession } from './state/session'
import { GameShell } from './ui/shell/GameShell'
import { Onboarding } from './ui/onboarding/Onboarding'
import { AdminApp } from './ui/admin/AdminApp'

/** Gra po zalogowaniu. `useGame` (GPS, wizyty, odświeżanie) startuje dopiero przy tokenie (R20, R21). */
function LiveGame({ session }: { session: Session }) {
  const game = useGame()
  return <GameShell session={session} game={game} actions={actions} Map={GameMap} />
}

export default function App() {
  if (window.location.pathname === '/admin' || window.location.pathname === '/admin/') {
    return <AdminApp />
  }
  return <PlayerApp />
}

function PlayerApp() {
  const session = useSession()
  if (!session.hasToken) return <Onboarding onRegister={session.register} />
  return (
    <LocationProvider demoEnabled={import.meta.env.VITE_DEMO_LOCATION === '1'}>
      <LiveGame session={session} />
    </LocationProvider>
  )
}
