import { useMemo, type CSSProperties } from 'react'
import type { AppData, LocalPlayer } from '../types'
import AppHeader from './AppHeader'

type Props = {
  data: AppData
  saveStatus: string
  onNavigate: (view: 'play' | 'courses' | 'stats') => void
  onNewHole: () => void
  onImport: () => void
  onExport: () => void
}

const scoreFor = (player: LocalPlayer) => player.shots.length + player.puttingStrokes
const toParLabel = (value: number) => value === 0 ? 'E' : value > 0 ? `+${value}` : String(value)

export default function StatsView({ data, saveStatus, onNavigate, onNewHole, onImport, onExport }: Props) {
  const stats = useMemo(() => {
    const roundsById = new Map(data.rounds.map((round) => [round.id, round]))
    const scorecards = data.courseRounds
      .filter((session) => session.status === 'completed')
      .sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''))
      .map((session) => {
        const rounds = session.roundIds.map((id) => roundsById.get(id))
        const playersById = new Map<string, LocalPlayer>()
        rounds.forEach((round) => round?.players.forEach((player) => {
          if (!playersById.has(player.id)) playersById.set(player.id, player)
        }))
        const players = [...playersById.values()].map((player) => {
          let strokes = 0
          let par = 0
          rounds.forEach((round, index) => {
            const result = round?.players.find((item) => item.id === player.id)
            if (!result || !session.holes[index]) return
            strokes += scoreFor(result)
            par += session.holes[index].par
          })
          return { id: player.id, name: player.name, color: player.color, strokes, par, toPar: strokes - par }
        }).sort((a, b) => a.toPar - b.toPar)
        const totalPar = session.holes.reduce((sum, hole) => sum + hole.par, 0)
        return { session, rounds, players, totalPar }
      })
    const best = scorecards.flatMap((scorecard) => scorecard.players.map((player) => ({ ...player, courseName: scorecard.session.courseName }))).sort((a, b) => a.toPar - b.toPar)[0]
    return {
      scorecards,
      distinctCourses: new Set(scorecards.map((scorecard) => scorecard.session.courseId)).size,
      best,
    }
  }, [data])

  return (
    <>
      <AppHeader activeView="stats" saveStatus={saveStatus} onNavigate={onNavigate} onNewHole={onNewHole} onImport={onImport} onExport={onExport} />
      <main className="stats-page page-width">
        <div className="section-heading"><div><span className="eyebrow">Saved course history</span><h1>Scorecards</h1><p>Every completed course is saved as its own round. Scores are never blended with unrelated holes or other course plays.</p></div></div>
        {!stats.scorecards.length ? (
          <section className="library-empty panel"><span className="eyebrow">No completed courses yet</span><h2>Your first scorecard starts with a course</h2><p>Play every hole in a saved course and finish the round to store its scorecard here.</p><button className="button primary" onClick={() => onNavigate('courses')}>Choose a course</button></section>
        ) : (
          <>
            <section className="stat-summary-grid course-stat-summary">
              <article><small>Course rounds</small><strong>{stats.scorecards.length}</strong><span>completed scorecards</span></article>
              <article><small>Courses played</small><strong>{stats.distinctCourses}</strong><span>unique playlists</span></article>
              <article className="accent"><small>Best course score</small><strong>{toParLabel(stats.best.toPar)}</strong><span>{stats.best.name} · {stats.best.courseName}</span></article>
              <article><small>Most recent</small><strong>{new Date(stats.scorecards[0].session.completedAt!).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</strong><span>{stats.scorecards[0].session.courseName}</span></article>
            </section>

            <section className="course-scorecard-list">
              {stats.scorecards.map(({ session, rounds, players, totalPar }) => (
                <article className="panel course-scorecard" key={session.id}>
                  <header className="scorecard-heading">
                    <div><span className="eyebrow">Completed course</span><h2>{session.courseName}</h2><p>{new Date(session.completedAt!).toLocaleString()} · {session.holes.length} holes · Par {totalPar}</p></div>
                    <div className="scorecard-player-totals">
                      {players.map((player) => <span key={player.id} style={{ '--player-color': player.color } as CSSProperties}><i /><small>{player.name}</small><strong>{player.strokes}</strong><b className={player.toPar <= 0 ? 'good' : ''}>{toParLabel(player.toPar)}</b></span>)}
                    </div>
                  </header>
                  <div className="table-scroll">
                    <table className="course-scorecard-table">
                      <thead><tr><th>Hole</th><th>Par</th>{players.map((player) => <th key={player.id}>{player.name}</th>)}</tr></thead>
                      <tbody>{session.holes.map((hole, index) => (
                        <tr key={`${hole.holeId}-${index}`}>
                          <td><b>{index + 1}</b><span><strong>{hole.name}</strong><small>Hole {hole.holeNumber}</small></span></td>
                          <td>{hole.par}</td>
                          {players.map((player) => {
                            const result = rounds[index]?.players.find((item) => item.id === player.id)
                            const strokes = result ? scoreFor(result) : 0
                            const relative = strokes - hole.par
                            return <td key={player.id}><strong>{strokes || '—'}</strong>{strokes > 0 && <small className={relative <= 0 ? 'good' : ''}>{toParLabel(relative)}</small>}</td>
                          })}
                        </tr>
                      ))}</tbody>
                      <tfoot><tr><td>Total</td><td>{totalPar}</td>{players.map((player) => <td key={player.id}><strong>{player.strokes}</strong><small className={player.toPar <= 0 ? 'good' : ''}>{toParLabel(player.toPar)}</small></td>)}</tr></tfoot>
                    </table>
                  </div>
                </article>
              ))}
            </section>
          </>
        )}
      </main>
    </>
  )
}
