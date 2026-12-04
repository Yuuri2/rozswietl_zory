import { GameShell } from './ui/shell/GameShell'
import { GameMapStub, actionsStub, useGameStub, useSessionStub } from './ui/stubs'

// Do C4: zaślepki B. Integracja = podmiana tych czterech importów na moduły B.
export default function App() {
  const session = useSessionStub()
  const game = useGameStub()
  return <GameShell session={session} game={game} actions={actionsStub} Map={GameMapStub} />
}
