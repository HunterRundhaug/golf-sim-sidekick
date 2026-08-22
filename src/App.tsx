import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import EmptyLibrary from './components/EmptyLibrary'
import PlayView from './components/PlayView'
import SetupView from './components/SetupView'
import { exportAppData, loadAppData, readBackup, saveAppData } from './storage'
import { emptyAppData, PLAYER_COLORS, type AppData, type Hole, type LocalPlayer, type Round } from './types'

export default function App() {
  const [data, setData] = useState<AppData>(emptyAppData)
  const [loaded, setLoaded] = useState(false)
  const [showSetup, setShowSetup] = useState(false)
  const [editingHoleId, setEditingHoleId] = useState<string | null>(null)
  const [saveStatus, setSaveStatus] = useState('Stored locally')
  const [notice, setNotice] = useState('')
  const importRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    loadAppData().then((saved) => {
      setData(saved)
      setLoaded(true)
    })
  }, [])

  useEffect(() => {
    if (!loaded) return
    setSaveStatus('Saving…')
    const timeout = window.setTimeout(() => {
      saveAppData(data)
        .then(() => setSaveStatus('Stored locally'))
        .catch(() => setSaveStatus('Save failed'))
    }, 300)
    return () => window.clearTimeout(timeout)
  }, [data, loaded])

  useEffect(() => {
    if (!notice) return
    const timeout = window.setTimeout(() => setNotice(''), 3500)
    return () => window.clearTimeout(timeout)
  }, [notice])

  if (!loaded) return <div className="loading-screen"><span className="brand-mark">FP</span><p>Opening your local course book…</p></div>

  const activeHole = data.holes.find((hole) => hole.id === data.activeHoleId) ?? data.holes[0]
  const activeRound = data.rounds.find((round) => round.id === data.activeRoundId && round.holeId === activeHole?.id)
    ?? data.rounds.find((round) => round.holeId === activeHole?.id)

  const createRound = (holeId: string): Round => {
    const now = new Date().toISOString()
    const player: LocalPlayer = {
      id: crypto.randomUUID(),
      name: 'Player 1',
      color: PLAYER_COLORS[0],
      shots: [],
    }
    return { id: crypto.randomUUID(), holeId, players: [player], activePlayerId: player.id, startedAt: now, updatedAt: now }
  }

  const saveHole = (hole: Hole) => {
    const isEditing = data.holes.some((item) => item.id === hole.id)
    if (isEditing) {
      setData((current) => ({
        ...current,
        holes: current.holes.map((item) => item.id === hole.id ? hole : item),
        activeHoleId: hole.id,
      }))
    } else {
      const round = createRound(hole.id)
      setData((current) => ({
        ...current,
        holes: [...current.holes, hole],
        rounds: [...current.rounds, round],
        activeHoleId: hole.id,
        activeRoundId: round.id,
      }))
    }
    setShowSetup(false)
    setEditingHoleId(null)
    setNotice(isEditing ? 'Hole changes saved locally.' : 'Hole saved locally. You are ready to play.')
  }

  const selectHole = (holeId: string) => {
    setData((current) => {
      const existing = current.rounds.find((round) => round.holeId === holeId)
      if (existing) return { ...current, activeHoleId: holeId, activeRoundId: existing.id }
      const round = createRound(holeId)
      return { ...current, rounds: [...current.rounds, round], activeHoleId: holeId, activeRoundId: round.id }
    })
  }

  const updateRound = (updated: Round) => {
    setData((current) => ({
      ...current,
      rounds: current.rounds.map((round) => round.id === updated.id ? updated : round),
    }))
  }

  const importBackup = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      const imported = await readBackup(file)
      if (!window.confirm('Replace the locally stored holes and rounds with this backup?')) return
      setData(imported)
      setShowSetup(false)
      setNotice('Backup imported successfully.')
    } catch (caught) {
      setNotice(caught instanceof Error ? caught.message : 'The backup could not be imported.')
    }
  }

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
      ) : !activeHole || !activeRound ? (
        <EmptyLibrary
          onCreate={() => {
            setEditingHoleId(null)
            setShowSetup(true)
          }}
          onImport={() => importRef.current?.click()}
        />
      ) : (
        <PlayView
          hole={activeHole}
          round={activeRound}
          holes={data.holes}
          saveStatus={saveStatus}
          onNewHole={() => {
            setEditingHoleId(null)
            setShowSetup(true)
          }}
          onEditHole={() => {
            setEditingHoleId(activeHole.id)
            setShowSetup(true)
          }}
          onSelectHole={selectHole}
          onUpdateRound={updateRound}
          onExport={() => exportAppData(data)}
          onImport={() => importRef.current?.click()}
        />
      )}
      {notice && <div className="toast" role="status">{notice}</div>}
    </div>
  )
}
