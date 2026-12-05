import { useState, type ComponentType } from 'react'
import type { GameActions, GameMapProps, GameState, Session } from '../../contracts/game'
import { useLocationControls } from '../../gps'
import t from '../../texts/pl'
import { LocationBanner } from '../banners/LocationBanner'
import { CollectionView } from '../collection/CollectionView'
import { GuildView } from '../guild/GuildView'
import { HexPanel } from '../hex/HexPanel'
import { Hud } from '../hud/Hud'
import { NavBar, type View } from '../nav/NavBar'
import { Onboarding } from '../onboarding/Onboarding'
import { RankingView } from '../ranking/RankingView'
import { LocationControls } from '../location/LocationControls'

export interface GameShellProps {
  session: Session
  game: GameState
  actions: GameActions
  Map: ComponentType<GameMapProps>
}

/** Układ aplikacji: onboarding albo HUD + baner + widok + nawigacja. Widoki bez routera (PLAN: stan w App). */
export function GameShell({ session, game, actions, Map }: GameShellProps) {
  const [view, setView] = useState<View>('map')
  const [selectedHex, setSelectedHex] = useState<string | null>(null)
  const location = useLocationControls()

  if (!session.hasToken) return <Onboarding onRegister={session.register} />

  return (
    <div className="shell">
      {game.me ? <Hud me={game.me} /> : <header className="hud">{t.common.loading}</header>}
      {location.mode === 'gps' && <LocationBanner status={game.gpsStatus} />}
      {location.demoEnabled && <LocationControls />}
      <main className="view">
        {view === 'map' && <Map game={game} selectedHex={selectedHex} onSelectHex={setSelectedHex} />}
        {view === 'map' && selectedHex && (
          <HexPanel hex={selectedHex} game={game} actions={actions} onClose={() => setSelectedHex(null)} />
        )}
        {view === 'guild' && <GuildView actions={actions} onChanged={game.refresh} />}
        {view === 'ranking' && <RankingView actions={actions} myNick={game.me?.nick} />}
        {view === 'collection' && game.me && <CollectionView zorki={game.zorki} me={game.me} />}
      </main>
      <NavBar view={view} onChange={setView} />
    </div>
  )
}
