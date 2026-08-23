import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import EmptyLibrary from './components/EmptyLibrary'
import CourseLibrary from './components/CourseLibrary'
import PlayView from './components/PlayView'
import SetupView from './components/SetupView'
import StatsView from './components/StatsView'
import { exportAppData, exportCourse, loadAppData, readImportFile, saveAppData, type CourseBundle } from './storage'
import { emptyAppData, PLAYER_COLORS, type AppData, type Course, type CourseRound, type Hole, type LocalPlayer, type Round } from './types'

type AppView = 'play' | 'courses' | 'stats'

const storageErrorMessage = (caught: unknown) => {
  if (caught instanceof DOMException) return `${caught.name}${caught.message ? `: ${caught.message}` : ''}`
  if (caught instanceof Error) return `${caught.name}: ${caught.message}`
  return String(caught || 'Unknown browser storage error')
}

export default function App() {
  const [data, setData] = useState<AppData>(emptyAppData)
  const [loaded, setLoaded] = useState(false)
  const [showSetup, setShowSetup] = useState(false)
  const [editingHoleId, setEditingHoleId] = useState<string | null>(null)
  const [view, setView] = useState<AppView>('play')
  const [saveStatus, setSaveStatus] = useState('Stored locally')
  const [notice, setNotice] = useState('')
  const [storageError, setStorageError] = useState('')
  const importRef = useRef<HTMLInputElement>(null)
  const saveSequence = useRef(0)

  useEffect(() => {
    let cancelled = false
    loadAppData()
      .then((saved) => {
        if (cancelled) return
        setData(saved)
        setLoaded(true)
      })
      .catch((caught) => {
        if (cancelled) return
        setLoaded(true)
        setSaveStatus('Storage unavailable')
        setStorageError(`Could not open browser storage on ${window.location.origin}. ${storageErrorMessage(caught)}`)
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!loaded) return
    const sequence = ++saveSequence.current
    setSaveStatus('Saving…')
    saveAppData(data)
      .then(() => {
        if (sequence === saveSequence.current) {
          setSaveStatus('Stored locally')
          setStorageError('')
        }
      })
      .catch((caught) => {
        if (sequence === saveSequence.current) {
          setSaveStatus('Save failed')
          const details = storageErrorMessage(caught)
          console.error('Fairway Plot browser storage save failed', caught)
          setStorageError(`Could not save on ${window.location.origin}. ${details}`)
        }
      })
  }, [data, loaded])

  useEffect(() => {
    if (!notice) return
    const timeout = window.setTimeout(() => setNotice(''), 3500)
    return () => window.clearTimeout(timeout)
  }, [notice])

  if (!loaded) return <div className="loading-screen"><span className="brand-mark">FP</span><p>Opening your local course book…</p></div>

  const activeCourseRound = data.courseRounds.find((courseRound) => courseRound.id === data.activeCourseRoundId && courseRound.status === 'active')
  const resumableCourseRound = activeCourseRound
    ?? [...data.courseRounds].reverse().find((courseRound) => courseRound.status === 'paused')
  const activeCourseHoleIndex = activeCourseRound
    ? Math.min(activeCourseRound.currentHoleIndex, activeCourseRound.holes.length - 1)
    : -1
  const activeCourseRoundRecords = activeCourseRound
    ? activeCourseRound.roundIds.map((id) => data.rounds.find((round) => round.id === id)).filter((round): round is Round => Boolean(round))
    : []
  const courseRoundRecordIds = new Set(data.courseRounds.flatMap((courseRound) => courseRound.roundIds))
  const courseHoleId = activeCourseRound?.holes[activeCourseHoleIndex]?.holeId
  const activeHole = data.holes.find((hole) => hole.id === courseHoleId)
    ?? data.holes.find((hole) => hole.id === data.activeHoleId)
    ?? data.holes[0]
  const activeRound = activeCourseRound
    ? data.rounds.find((round) => round.id === activeCourseRound.roundIds[activeCourseHoleIndex])
    : data.rounds.find((round) => round.id === data.activeRoundId && round.holeId === activeHole?.id && !courseRoundRecordIds.has(round.id))
      ?? data.rounds.find((round) => round.holeId === activeHole?.id && !courseRoundRecordIds.has(round.id))

  const createRound = (holeId: string, roster?: LocalPlayer[]): Round => {
    const now = new Date().toISOString()
    const player: LocalPlayer = {
      id: crypto.randomUUID(),
      name: 'Player 1',
      color: PLAYER_COLORS[0],
      shots: [],
      puttingStrokes: 0,
    }
    const players = roster?.length
      ? roster.map((item) => ({ ...item, shots: [], puttingStrokes: 0 }))
      : [player]
    return { id: crypto.randomUUID(), holeId, players, activePlayerId: players[0].id, startedAt: now, updatedAt: now }
  }

  const saveHole = (hole: Hole) => {
    const isEditing = data.holes.some((item) => item.id === hole.id)
    if (isEditing) {
      setData((current) => ({
        ...current,
        holes: current.holes.map((item) => item.id === hole.id ? hole : item),
        activeHoleId: activeCourseRound ? current.activeHoleId : hole.id,
      }))
    } else {
      const round = createRound(hole.id)
      setData((current) => ({
        ...current,
        holes: [...current.holes, hole],
        rounds: [...current.rounds, round],
        activeHoleId: activeCourseRound ? current.activeHoleId : hole.id,
        activeRoundId: activeCourseRound ? current.activeRoundId : round.id,
      }))
    }
    setShowSetup(false)
    setEditingHoleId(null)
    setNotice(isEditing ? 'Hole changes saved locally.' : 'Hole saved locally. You are ready to play.')
  }

  const selectHole = (holeId: string) => {
    setData((current) => {
      const courseIds = new Set(current.courseRounds.flatMap((courseRound) => courseRound.roundIds))
      const existing = current.rounds.find((round) => round.holeId === holeId && !courseIds.has(round.id))
      if (existing) return { ...current, activeHoleId: holeId, activeRoundId: existing.id, activeCourseRoundId: null }
      const round = createRound(holeId)
      return { ...current, rounds: [...current.rounds, round], activeHoleId: holeId, activeRoundId: round.id, activeCourseRoundId: null }
    })
  }

  const updateRound = (updated: Round) => {
    setData((current) => {
      const courseSession = current.courseRounds.find((item) => item.id === current.activeCourseRoundId && item.status === 'active')
      const belongsToCourse = courseSession?.roundIds.includes(updated.id)
      const original = current.rounds.find((round) => round.id === updated.id)
      const rosterChanged = belongsToCourse && original && (
        original.players.length !== updated.players.length
        || original.players.some((player, index) => player.id !== updated.players[index]?.id || player.name !== updated.players[index]?.name)
      )
      return {
        ...current,
        rounds: current.rounds.map((round) => {
          if (round.id === updated.id) return updated
          if (!courseSession || !rosterChanged || !courseSession.roundIds.includes(round.id)) return round
          const players = updated.players.map((player) => {
            const existing = round.players.find((item) => item.id === player.id)
            return existing
              ? { ...existing, name: player.name, color: player.color }
              : { ...player, shots: [], puttingStrokes: 0 }
          })
          return { ...round, players, activePlayerId: players.some((player) => player.id === round.activePlayerId) ? round.activePlayerId : players[0].id }
        }),
      }
    })
  }

  const saveCourse = (course: Course) => {
    setData((current) => ({
      ...current,
      courses: current.courses.some((item) => item.id === course.id)
        ? current.courses.map((item) => item.id === course.id ? course : item)
        : [...current.courses, course],
    }))
    setNotice('Course saved locally.')
  }

  const deleteCourse = (course: Course) => {
    if (!window.confirm(`Delete ${course.name}? Completed scorecards will stay in Stats.`)) return
    setData((current) => ({ ...current, courses: current.courses.filter((item) => item.id !== course.id) }))
    setNotice('Course deleted. Historical scorecards were kept.')
  }

  const playCourse = (course: Course) => {
    const courseHoles = course.holeIds.map((id) => data.holes.find((hole) => hole.id === id)).filter((hole): hole is Hole => Boolean(hole))
    if (!courseHoles.length) {
      setNotice('This course has no playable holes.')
      return
    }
    if (resumableCourseRound && !window.confirm(`Start a new ${course.name} round? Your in-progress ${resumableCourseRound.courseName} round will be archived as unfinished.`)) return
    const sourceRoster = activeRound?.players ?? []
    const roster = sourceRoster.length
      ? sourceRoster.map((player) => ({ ...player, shots: [], puttingStrokes: 0 }))
      : undefined
    const rounds = courseHoles.map((hole) => createRound(hole.id, roster))
    const now = new Date().toISOString()
    const courseRound: CourseRound = {
      id: crypto.randomUUID(),
      courseId: course.id,
      courseName: course.name,
      holes: courseHoles.map((hole) => ({ holeId: hole.id, name: hole.name, holeNumber: hole.holeNumber, par: hole.par })),
      roundIds: rounds.map((round) => round.id),
      currentHoleIndex: 0,
      status: 'active',
      startedAt: now,
      updatedAt: now,
    }
    setData((current) => ({
      ...current,
      rounds: [...current.rounds, ...rounds],
      courseRounds: [...current.courseRounds.map((item) => item.id === resumableCourseRound?.id ? { ...item, status: 'abandoned' as const, updatedAt: now } : item), courseRound],
      activeCourseRoundId: courseRound.id,
      activeHoleId: courseHoles[0].id,
      activeRoundId: rounds[0].id,
    }))
    setView('play')
    setNotice(`${course.name} started. Set up your players before the first stroke.`)
  }

  const resumeCourse = () => {
    if (!resumableCourseRound) return
    const index = Math.min(resumableCourseRound.currentHoleIndex, resumableCourseRound.holes.length - 1)
    setData((current) => ({
      ...current,
      courseRounds: current.courseRounds.map((courseRound) => courseRound.id === resumableCourseRound.id ? { ...courseRound, status: 'active', updatedAt: new Date().toISOString() } : courseRound),
      activeCourseRoundId: resumableCourseRound.id,
      activeHoleId: resumableCourseRound.holes[index].holeId,
      activeRoundId: resumableCourseRound.roundIds[index],
    }))
    setView('play')
  }

  const playSingleHole = () => {
    setData((current) => {
      const courseIds = new Set(current.courseRounds.flatMap((courseRound) => courseRound.roundIds))
      const preferredHoleId = activeCourseRound?.holes[activeCourseHoleIndex]?.holeId ?? current.activeHoleId ?? current.holes[0]?.id
      if (!preferredHoleId) return current
      const existing = current.rounds.find((round) => round.holeId === preferredHoleId && !courseIds.has(round.id))
      const standaloneRound = existing ?? createRound(preferredHoleId)
      return {
        ...current,
        rounds: existing ? current.rounds : [...current.rounds, standaloneRound],
        courseRounds: current.courseRounds.map((courseRound) => courseRound.id === activeCourseRound?.id ? { ...courseRound, status: 'paused', updatedAt: new Date().toISOString() } : courseRound),
        activeCourseRoundId: null,
        activeHoleId: preferredHoleId,
        activeRoundId: standaloneRound.id,
      }
    })
    setView('play')
    if (activeCourseRound) setNotice(`${activeCourseRound.courseName} paused. You can resume it from Courses.`)
  }

  const completeCourseHole = () => {
    if (!activeCourseRound) return
    const now = new Date().toISOString()
    const isLastHole = activeCourseHoleIndex >= activeCourseRound.holes.length - 1
    const nextIndex = isLastHole ? activeCourseHoleIndex : activeCourseHoleIndex + 1
    setData((current) => ({
      ...current,
      rounds: current.rounds.map((round) => round.id === activeCourseRound.roundIds[activeCourseHoleIndex]
        ? { ...round, completedAt: now, updatedAt: now }
        : round),
      courseRounds: current.courseRounds.map((courseRound) => courseRound.id === activeCourseRound.id
        ? { ...courseRound, currentHoleIndex: nextIndex, status: isLastHole ? 'completed' : 'active', updatedAt: now, ...(isLastHole ? { completedAt: now } : {}) }
        : courseRound),
      activeCourseRoundId: isLastHole ? null : activeCourseRound.id,
      activeHoleId: activeCourseRound.holes[nextIndex].holeId,
      activeRoundId: activeCourseRound.roundIds[nextIndex],
    }))
    if (isLastHole) {
      setView('stats')
      setNotice(`${activeCourseRound.courseName} complete. Scorecard saved.`)
    } else {
      setNotice(`Hole ${activeCourseHoleIndex + 1} saved. Moving to ${activeCourseRound.holes[nextIndex].name}.`)
    }
  }

  const mergeImportedCourse = (bundle: CourseBundle) => {
    setData((current) => {
      const importedHoleIds = new Set(bundle.holes.map((hole) => hole.id))
      const courseRoundIds = new Set(current.courseRounds.flatMap((courseRound) => courseRound.roundIds))
      const holes = [
        ...current.holes.map((hole) => importedHoleIds.has(hole.id) ? bundle.holes.find((item) => item.id === hole.id)! : hole),
        ...bundle.holes.filter((hole) => !current.holes.some((item) => item.id === hole.id)),
      ]
      const newRounds = bundle.holes
        .filter((hole) => !current.rounds.some((round) => round.holeId === hole.id && !courseRoundIds.has(round.id)))
        .map((hole) => createRound(hole.id))
      return {
        ...current,
        holes,
        rounds: [...current.rounds, ...newRounds],
        courses: current.courses.some((course) => course.id === bundle.course.id)
          ? current.courses.map((course) => course.id === bundle.course.id ? bundle.course : course)
          : [...current.courses, bundle.course],
      }
    })
    setShowSetup(false)
    setView('courses')
    setNotice(`${bundle.course.name} imported with ${bundle.holes.length} hole${bundle.holes.length === 1 ? '' : 's'}.`)
  }

  const importFile = async (file: File) => {
    const imported = await readImportFile(file)
    if (imported.kind === 'course') {
      mergeImportedCourse(imported.data)
      return
    }
    if (!window.confirm('Replace the locally stored holes, courses, rounds, and scorecards with this backup?')) return
    setData(imported.data)
    setShowSetup(false)
    setView('play')
    setNotice('Backup imported successfully.')
  }

  const importBackup = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      await importFile(file)
    } catch (caught) {
      setNotice(caught instanceof Error ? caught.message : 'The file could not be imported.')
    }
  }

  const exportSingleCourse = (course: Course) => {
    try {
      exportCourse(course, data.holes)
      setNotice(`${course.name} course file exported.`)
    } catch (caught) {
      setNotice(caught instanceof Error ? caught.message : 'The course could not be exported.')
    }
  }

  const openNewHole = () => {
    setEditingHoleId(null)
    setShowSetup(true)
  }

  const navigate = (nextView: AppView) => {
    setView(nextView)
  }

  const exportData = () => exportAppData(data)
  const importData = () => importRef.current?.click()
  const rosterLocked = Boolean(activeCourseRound && activeCourseHoleIndex > 0)

  return (
    <div className="app-shell">
      <input ref={importRef} className="sr-only" type="file" accept="application/json,.json" onChange={importBackup} />
      {showSetup ? (
        <SetupView
          key={editingHoleId ?? 'new-hole'}
          initialHole={data.holes.find((hole) => hole.id === editingHoleId)}
          onCancel={() => {
            setShowSetup(false)
            setEditingHoleId(null)
          }}
          onSave={saveHole}
        />
      ) : !data.holes.length ? (
        <EmptyLibrary
          onCreate={openNewHole}
          onImport={importData}
        />
      ) : view === 'courses' ? (
        <CourseLibrary
          holes={data.holes}
          courses={data.courses}
          activeCourseRound={resumableCourseRound}
          saveStatus={saveStatus}
          onNavigate={navigate}
          onNewHole={openNewHole}
          onImport={importData}
          onExport={exportData}
          onSaveCourse={saveCourse}
          onDeleteCourse={deleteCourse}
          onPlayCourse={playCourse}
          onExportCourse={exportSingleCourse}
          onResumeCourse={resumeCourse}
          onPlaySingle={playSingleHole}
        />
      ) : view === 'stats' ? (
        <StatsView data={data} saveStatus={saveStatus} onNavigate={navigate} onNewHole={openNewHole} onImport={importData} onExport={exportData} />
      ) : !activeHole || !activeRound ? (
        <EmptyLibrary onCreate={openNewHole} onImport={importData} />
      ) : (
        <PlayView
          hole={activeHole}
          round={activeRound}
          holes={data.holes}
          saveStatus={saveStatus}
          onNewHole={openNewHole}
          onEditHole={() => {
            setEditingHoleId(activeHole.id)
            setShowSetup(true)
          }}
          onSelectHole={selectHole}
          onUpdateRound={updateRound}
          onExport={exportData}
          onImport={importData}
          onNavigate={navigate}
          courseContext={activeCourseRound ? { courseRound: activeCourseRound, rounds: activeCourseRoundRecords } : undefined}
          rosterLocked={rosterLocked}
          onCompleteHole={completeCourseHole}
          onExitCourse={playSingleHole}
        />
      )}
      {notice && <div className="toast" role="status">{notice}</div>}
      {storageError && <div className="storage-error-banner" role="alert"><strong>Browser storage failed</strong><span>{storageError}</span><button onClick={() => setStorageError('')} aria-label="Dismiss storage error">×</button></div>}
    </div>
  )
}
