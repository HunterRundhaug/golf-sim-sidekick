import { useEffect, useMemo, useState, type CSSProperties, type FormEvent } from 'react'
import {
  angleBetween,
  currentBall,
  distance,
  pinWorld,
  pointFromShot,
  recalculateShots,
} from '../math'
import { PLAYER_COLORS, type Hole, type LocalPlayer, type Round, type Shot } from '../types'
import CourseBoard from './CourseBoard'

type Props = {
  hole: Hole
  round: Round
  holes: Hole[]
  saveStatus: string
  onNewHole: () => void
  onEditHole: () => void
  onSelectHole: (holeId: string) => void
  onUpdateRound: (round: Round) => void
  onExport: () => void
  onImport: () => void
}

export default function PlayView({
  hole,
  round,
  holes,
  saveStatus,
  onNewHole,
  onEditHole,
  onSelectHole,
  onUpdateRound,
  onExport,
  onImport,
}: Props) {
  const [showGrid, setShowGrid] = useState(true)
  const [forward, setForward] = useState('')
  const [sideways, setSideways] = useState('0')
  const [side, setSide] = useState<'left' | 'right'>('right')
  const [editingIndex, setEditingIndex] = useState<number | null>(null)
  const [formError, setFormError] = useState('')

  const activePlayer = round.players.find((player) => player.id === round.activePlayerId) ?? round.players[0]
  const shots = activePlayer.shots
  const ball = currentBall(shots)
  const pin = pinWorld(hole)
  const aimOrigin = editingIndex === null ? ball : shots[editingIndex].start
  const defaultAim = useMemo(
    () => shots.length === 0 ? hole.teeAimAngle : angleBetween(ball, pin),
    [shots, hole.teeAimAngle, ball.x, ball.y, pin.x, pin.y],
  )
  const [aimAngle, setAimAngle] = useState(defaultAim)

  useEffect(() => {
    setEditingIndex(null)
    setForward('')
    setSideways('0')
    setAimAngle(shots.length === 0 ? hole.teeAimAngle : angleBetween(currentBall(shots), pinWorld(hole)))
  }, [hole.id, round.id, activePlayer.id])

  const remaining = distance(ball, pin)

  const resetForm = (shots: Shot[]) => {
    setEditingIndex(null)
    setForward('')
    setSideways('0')
    setSide('right')
    const newBall = currentBall(shots)
    setAimAngle(shots.length === 0 ? hole.teeAimAngle : angleBetween(newBall, pin))
    setFormError('')
  }

  const updateActiveShots = (nextShots: Shot[]) => {
    onUpdateRound({
      ...round,
      players: round.players.map((player) => player.id === activePlayer.id ? { ...player, shots: nextShots } : player),
      updatedAt: new Date().toISOString(),
    })
  }

  const submitShot = (event: FormEvent) => {
    event.preventDefault()
    const forwardYards = Number(forward)
    const lateralMagnitude = Math.abs(Number(sideways))
    if (!Number.isFinite(forwardYards) || forwardYards <= 0 || !Number.isFinite(lateralMagnitude)) {
      setFormError('Enter a forward distance greater than zero and a valid sideways distance.')
      return
    }
    const sidewaysYards = side === 'right' ? lateralMagnitude : -lateralMagnitude
    const start = aimOrigin
    const shot: Shot = {
      id: editingIndex === null ? crypto.randomUUID() : shots[editingIndex].id,
      number: editingIndex === null ? shots.length + 1 : editingIndex + 1,
      start,
      end: pointFromShot(start, aimAngle, forwardYards, sidewaysYards),
      aimAngle,
      forwardYards,
      sidewaysYards,
    }
    const changed = [...shots]
    if (editingIndex === null) changed.push(shot)
    else changed[editingIndex] = shot
    const recalculated = recalculateShots(changed)
    updateActiveShots(recalculated)
    resetForm(recalculated)
  }

  const editShot = (index: number) => {
    const shot = shots[index]
    setEditingIndex(index)
    setForward(String(shot.forwardYards))
    setSideways(String(Math.abs(shot.sidewaysYards)))
    setSide(shot.sidewaysYards < 0 ? 'left' : 'right')
    setAimAngle(shot.aimAngle)
    setFormError('')
  }

  const undo = () => {
    if (!shots.length) return
    const nextShots = shots.slice(0, -1)
    updateActiveShots(nextShots)
    resetForm(nextShots)
  }

  const restartPlayer = () => {
    if (shots.length && !window.confirm(`Restart ${activePlayer.name} and remove their recorded shots?`)) return
    updateActiveShots([])
    resetForm([])
  }

  const restartAll = () => {
    const hasShots = round.players.some((player) => player.shots.length)
    if (hasShots && !window.confirm('Restart this hole for every player and remove all recorded shots?')) return
    const players = round.players.map((player) => ({ ...player, shots: [] }))
    onUpdateRound({ ...round, players, startedAt: new Date().toISOString(), updatedAt: new Date().toISOString() })
    resetForm([])
  }

  const resetAim = () => {
    const isFirstShot = editingIndex === null && shots.length === 0
    setAimAngle(isFirstShot ? hole.teeAimAngle : angleBetween(aimOrigin, pin))
  }

  const switchPlayer = (playerId: string) => {
    if (playerId === activePlayer.id) return
    onUpdateRound({ ...round, activePlayerId: playerId, updatedAt: new Date().toISOString() })
  }

  const addPlayer = () => {
    if (round.players.length >= PLAYER_COLORS.length) return
    const usedNumbers = new Set(round.players.map((player) => {
      const match = player.name.match(/^Player (\d+)$/)
      return match ? Number(match[1]) : 0
    }))
    let playerNumber = 1
    while (usedNumbers.has(playerNumber)) playerNumber += 1
    const player: LocalPlayer = {
      id: crypto.randomUUID(),
      name: `Player ${playerNumber}`,
      color: PLAYER_COLORS[round.players.length],
      shots: [],
    }
    onUpdateRound({ ...round, players: [...round.players, player], activePlayerId: player.id, updatedAt: new Date().toISOString() })
  }

  const renamePlayer = (player: LocalPlayer) => {
    const name = window.prompt('Player name', player.name)?.trim()
    if (!name || name === player.name) return
    onUpdateRound({
      ...round,
      players: round.players.map((item) => item.id === player.id ? { ...item, name } : item),
      updatedAt: new Date().toISOString(),
    })
  }

  const removePlayer = (player: LocalPlayer) => {
    if (round.players.length === 1) return
    if (player.shots.length && !window.confirm(`Remove ${player.name} and their ${player.shots.length} recorded shot${player.shots.length === 1 ? '' : 's'}?`)) return
    const players = round.players.filter((item) => item.id !== player.id)
    onUpdateRound({
      ...round,
      players,
      activePlayerId: player.id === activePlayer.id ? players[0].id : activePlayer.id,
      updatedAt: new Date().toISOString(),
    })
  }

  return (
    <>
      <header className="app-header">
        <div className="page-width header-inner">
          <div className="brand"><span className="brand-mark">FP</span><span><strong>Fairway Plot</strong><small>Simulator shot tracker</small></span></div>
          <nav className="header-actions" aria-label="App actions">
            <span className="save-status"><i />{saveStatus}</span>
            <button className="text-button" onClick={onImport}>Import</button>
            <button className="text-button" onClick={onExport}>Export</button>
            <button className="button primary small" onClick={onNewHole}>＋ New hole</button>
          </nav>
        </div>
      </header>

      <main className="play-page page-width">
        <section className="hole-toolbar">
          <div>
            <span className="eyebrow">Now playing</span>
            <div className="hole-title-row">
              <select className="hole-selector" value={hole.id} onChange={(event) => onSelectHole(event.target.value)} aria-label="Select hole">
                {holes.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
              </select>
              <button className="edit-hole-button" onClick={onEditHole} aria-label={`Edit ${hole.name}`}>Edit hole</button>
            </div>
            <p>Hole {hole.holeNumber} · Par {hole.par} · {Math.round(hole.distanceYards)} yards</p>
          </div>
        </section>

        <section className="player-roster" aria-label="Local players">
          <div className="roster-label"><span className="eyebrow">Local party</span><small>Select the golfer taking the next shot</small></div>
          <div className="player-chips">
            {round.players.map((player) => (
              <div className={`player-chip ${player.id === activePlayer.id ? 'active' : ''}`} key={player.id} style={{ '--player-color': player.color } as CSSProperties}>
                <button className="player-switch" onClick={() => switchPlayer(player.id)}>
                  <i />
                  <span><strong>{player.name}</strong><small>{player.shots.length ? `${player.shots.length} shot${player.shots.length === 1 ? '' : 's'}` : 'On tee'}</small></span>
                  {player.id === activePlayer.id && <b>Active</b>}
                </button>
                <button className="player-tool" onClick={() => renamePlayer(player)} aria-label={`Rename ${player.name}`}>✎</button>
                {round.players.length > 1 && <button className="player-tool remove" onClick={() => removePlayer(player)} aria-label={`Remove ${player.name}`}>×</button>}
              </div>
            ))}
            <button className="add-player-button" onClick={addPlayer} disabled={round.players.length >= PLAYER_COLORS.length}>＋ Add player</button>
          </div>
        </section>

        <div className="play-layout">
          <section className="map-column">
            <CourseBoard
              hole={hole}
              shots={shots}
              players={round.players}
              activePlayerId={activePlayer.id}
              activePlayerName={activePlayer.name}
              shotNumber={shots.length + 1}
              remainingYards={remaining}
              aimOrigin={aimOrigin}
              aimAngle={aimAngle}
              showGrid={showGrid}
              onAimChange={setAimAngle}
            />
            <div className="map-toolbar">
              <label className="toggle"><input type="checkbox" checked={showGrid} onChange={(event) => setShowGrid(event.target.checked)} /><span /> Yardage grid</label>
              <button className="text-button" onClick={resetAim}>{shots.length === 0 && editingIndex === null ? 'Reset tee aim' : 'Aim at pin'}</button>
              <button className="text-button" onClick={undo} disabled={!shots.length}>Undo {activePlayer.name}</button>
              <button className="text-button danger" onClick={restartPlayer}>Restart player</button>
              <button className="text-button danger" onClick={restartAll}>Restart all</button>
            </div>
          </section>

          <aside className="side-column">
            <section className="panel shot-entry">
              <div className="panel-title-row">
                <div><span className="eyebrow">{activePlayer.name} · {editingIndex === null ? `Shot ${shots.length + 1}` : `Editing shot ${editingIndex + 1}`}</span><h2>Record simulator result</h2></div>
                {editingIndex !== null && <button className="text-button" onClick={() => resetForm(shots)}>Cancel</button>}
              </div>
              <p className="helper">Distances are measured from the orange aim line.</p>
              <form onSubmit={submitShot}>
                <label className="field">
                  <span>Forward travel</span>
                  <div className="input-suffix"><input type="number" inputMode="decimal" min="0" step="0.1" placeholder="e.g. 185" value={forward} onChange={(event) => setForward(event.target.value)} autoFocus /><b>yd</b></div>
                </label>
                <div className="sideways-row">
                  <label className="field">
                    <span>Sideways travel</span>
                    <div className="input-suffix"><input type="number" inputMode="decimal" min="0" step="0.1" value={sideways} onChange={(event) => setSideways(event.target.value)} /><b>yd</b></div>
                  </label>
                  <label className="field side-select"><span>Direction</span><select value={side} onChange={(event) => setSide(event.target.value as 'left' | 'right')}><option value="right">Right</option><option value="left">Left</option></select></label>
                </div>
                {formError && <p className="error-message">{formError}</p>}
                <button className="button accent full" type="submit">{editingIndex === null ? 'Plot shot' : 'Update shot'} <span>→</span></button>
              </form>
            </section>

            <section className="panel shot-history">
              <div className="panel-title-row"><div><span className="eyebrow">{activePlayer.name}</span><h2>Shot history</h2></div><span className="count-badge">{shots.length}</span></div>
              {shots.length ? (
                <ol>
                  {shots.map((shot, index) => (
                    <li key={shot.id} className={editingIndex === index ? 'editing' : ''}>
                      <span className="history-number">{shot.number}</span>
                      <span><strong>{shot.forwardYards} yd forward</strong><small>{Math.abs(shot.sidewaysYards)} yd {shot.sidewaysYards < 0 ? 'left' : 'right'}</small></span>
                      <button className="text-button" onClick={() => editShot(index)}>Edit</button>
                    </li>
                  ))}
                </ol>
              ) : <div className="empty-history"><span>⌁</span><p>Your plotted shots will appear here.</p></div>}
            </section>
          </aside>
        </div>
      </main>
    </>
  )
}
