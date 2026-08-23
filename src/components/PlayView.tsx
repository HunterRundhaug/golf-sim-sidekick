import { useEffect, useMemo, useState, type CSSProperties, type FormEvent } from 'react'
import {
  angleBetween,
  currentBall,
  distance,
  pinWorld,
  pointFromShot,
  recalculateShots,
} from '../math'
import { PLAYER_COLORS, type CourseRound, type Hole, type LocalPlayer, type Round, type Shot } from '../types'
import AppHeader from './AppHeader'
import CourseBoard from './CourseBoard'

const toParLabel = (value: number) => value === 0 ? 'E' : value > 0 ? `+${value}` : String(value)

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
  onNavigate: (view: 'play' | 'courses' | 'stats') => void
  courseContext?: { courseRound: CourseRound; rounds: Round[] }
  rosterLocked?: boolean
  onCompleteHole?: () => void
  onExitCourse?: () => void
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
  onNavigate,
  courseContext,
  rosterLocked = false,
  onCompleteHole,
  onExitCourse,
}: Props) {
  const [showGrid, setShowGrid] = useState(false)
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

  const updatePuttingStrokes = (delta: number) => {
    onUpdateRound({
      ...round,
      players: round.players.map((player) => player.id === activePlayer.id
        ? { ...player, puttingStrokes: Math.max(0, player.puttingStrokes + delta) }
        : player),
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
    if ((shots.length || activePlayer.puttingStrokes) && !window.confirm(`Restart ${activePlayer.name} and remove their recorded strokes?`)) return
    onUpdateRound({
      ...round,
      players: round.players.map((player) => player.id === activePlayer.id ? { ...player, shots: [], puttingStrokes: 0 } : player),
      updatedAt: new Date().toISOString(),
    })
    resetForm([])
  }

  const restartAll = () => {
    const hasStrokes = round.players.some((player) => player.shots.length || player.puttingStrokes)
    if (hasStrokes && !window.confirm('Restart this hole for every player and remove all recorded strokes?')) return
    const players = round.players.map((player) => ({ ...player, shots: [], puttingStrokes: 0 }))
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
      puttingStrokes: 0,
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
    const recordedStrokes = player.shots.length + player.puttingStrokes
    if (recordedStrokes && !window.confirm(`Remove ${player.name} and their ${recordedStrokes} recorded stroke${recordedStrokes === 1 ? '' : 's'}?`)) return
    const players = round.players.filter((item) => item.id !== player.id)
    onUpdateRound({
      ...round,
      players,
      activePlayerId: player.id === activePlayer.id ? players[0].id : activePlayer.id,
      updatedAt: new Date().toISOString(),
    })
  }

  const scoreFor = (player: LocalPlayer) => player.shots.length + player.puttingStrokes
  const allPlayersHaveScore = round.players.every((player) => scoreFor(player) > 0)
  const courseHoleIndex = courseContext?.courseRound.currentHoleIndex ?? -1
  const courseScoreFor = (playerId: string) => {
    if (!courseContext) {
      const player = round.players.find((item) => item.id === playerId)
      const strokes = player ? scoreFor(player) : 0
      return { strokes, toPar: strokes ? strokes - hole.par : 0 }
    }
    let strokes = 0
    let parPlayed = 0
    courseContext.rounds.slice(0, courseHoleIndex + 1).forEach((holeRound, index) => {
      const player = holeRound.players.find((item) => item.id === playerId)
      const holeStrokes = player ? scoreFor(player) : 0
      const countsTowardScore = Boolean(holeRound.completedAt) || (index === courseHoleIndex && holeStrokes > 0)
      if (!countsTowardScore) return
      strokes += holeStrokes
      parPlayed += courseContext.courseRound.holes[index].par
    })
    return { strokes, toPar: strokes - parPlayed }
  }
  const activeCourseScore = courseScoreFor(activePlayer.id)
  const activeHoleStrokes = scoreFor(activePlayer)
  const activeHoleToPar = activeHoleStrokes ? activeHoleStrokes - hole.par : 0

  return (
    <>
      <AppHeader activeView="play" saveStatus={saveStatus} onNavigate={onNavigate} onNewHole={onNewHole} onImport={onImport} onExport={onExport} />

      <main className="play-page page-width">
        <section className="hole-toolbar">
          <div>
            <span className="eyebrow">{courseContext ? `${courseContext.courseRound.courseName} · Hole ${courseHoleIndex + 1} of ${courseContext.courseRound.holes.length}` : 'Now playing'}</span>
            <div className="hole-title-row">
              {courseContext ? <h1 className="course-hole-title">{hole.name}</h1> : (
                <select className="hole-selector" value={hole.id} onChange={(event) => onSelectHole(event.target.value)} aria-label="Select hole">
                  {holes.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
                </select>
              )}
              <button className="edit-hole-button" onClick={onEditHole} aria-label={`Edit ${hole.name}`}>Edit hole</button>
            </div>
            <p>Hole {hole.holeNumber} · Par {hole.par} · {Math.round(hole.distanceYards)} yards</p>
          </div>
          {courseContext && <button className="button ghost" onClick={onExitCourse}>Switch to single-hole play</button>}
        </section>

        {courseContext && (
          <section className="course-progress-panel">
            <div className="course-progress-track" aria-label="Course progress">
              {courseContext.courseRound.holes.map((item, index) => (
                <span key={`${item.holeId}-${index}`} className={index < courseHoleIndex ? 'complete' : index === courseHoleIndex ? 'current' : ''} title={`${index + 1}. ${item.name}`}><b>{index + 1}</b><small>{item.par}</small></span>
              ))}
            </div>
            <div className="course-running-scores">
              {round.players.map((player) => {
                const courseScore = courseScoreFor(player.id)
                return <span key={player.id} style={{ '--player-color': player.color } as CSSProperties}><i /><b>{player.name}</b><strong>{courseScore.strokes}</strong><small>{toParLabel(courseScore.toPar)}</small></span>
              })}
            </div>
          </section>
        )}

        <section className="player-roster" aria-label="Local players">
          <div className="roster-label"><span className="eyebrow">Local party</span><small>{courseContext && !rosterLocked ? 'Add everyone before finishing hole one' : 'Select the golfer taking the next shot'}</small></div>
          <div className="player-chips">
            {round.players.map((player) => (
              <div className={`player-chip ${player.id === activePlayer.id ? 'active' : ''}`} key={player.id} style={{ '--player-color': player.color } as CSSProperties}>
                <button className="player-switch" onClick={() => switchPlayer(player.id)}>
                  <i />
                  <span><strong>{player.name}</strong><small>{scoreFor(player) ? `${scoreFor(player)} stroke${scoreFor(player) === 1 ? '' : 's'}` : 'On tee'}</small></span>
                  {player.id === activePlayer.id && <b>Active</b>}
                </button>
                {!rosterLocked && <button className="player-tool" onClick={() => renamePlayer(player)} aria-label={`Rename ${player.name}`}>✎</button>}
                {!rosterLocked && round.players.length > 1 && <button className="player-tool remove" onClick={() => removePlayer(player)} aria-label={`Remove ${player.name}`}>×</button>}
              </div>
            ))}
            {!rosterLocked && <button className="add-player-button" onClick={addPlayer} disabled={round.players.length >= PLAYER_COLORS.length}>＋ Add player</button>}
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
              totalStrokes={activeCourseScore.strokes}
              scoreToPar={toParLabel(activeCourseScore.toPar)}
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

            <section className="panel putting-panel">
              <div className="putting-heading">
                <div><span className="eyebrow">At the green</span><h2>Finish the hole</h2></div>
                <span className="hole-score-total"><strong>{activeHoleStrokes}</strong><b>strokes</b><em className={activeHoleToPar <= 0 ? 'good' : ''}>{toParLabel(activeHoleToPar)}</em></span>
              </div>
              <div className="putting-controls simple">
                <span><small>Added strokes</small><strong>{activePlayer.puttingStrokes}</strong></span>
                <button className="putting-minus" onClick={() => updatePuttingStrokes(-1)} disabled={!activePlayer.puttingStrokes} aria-label="Remove one added stroke">−</button>
                <button className="button primary" onClick={() => updatePuttingStrokes(1)}>＋ Add stroke</button>
              </div>
              {courseContext && (
                <div className="finish-hole-block">
                  <small>{allPlayersHaveScore ? 'All players scored' : 'Every player needs a stroke'}</small>
                  <button className="button accent" onClick={onCompleteHole} disabled={!allPlayersHaveScore}>{courseHoleIndex === courseContext.courseRound.holes.length - 1 ? 'Complete round →' : `Finish hole ${courseHoleIndex + 1} →`}</button>
                </div>
              )}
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
