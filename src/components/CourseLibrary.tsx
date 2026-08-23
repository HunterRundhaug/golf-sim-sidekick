import { useMemo, useState, type FormEvent } from 'react'
import type { Course, CourseRound, Hole } from '../types'
import AppHeader from './AppHeader'

type Props = {
  holes: Hole[]
  courses: Course[]
  activeCourseRound?: CourseRound
  saveStatus: string
  onNavigate: (view: 'play' | 'courses' | 'stats') => void
  onNewHole: () => void
  onImport: () => void
  onExport: () => void
  onSaveCourse: (course: Course) => void
  onDeleteCourse: (course: Course) => void
  onPlayCourse: (course: Course) => void
  onExportCourse: (course: Course) => void
  onResumeCourse: () => void
  onPlaySingle: () => void
}

export default function CourseLibrary({
  holes,
  courses,
  activeCourseRound,
  saveStatus,
  onNavigate,
  onNewHole,
  onImport,
  onExport,
  onSaveCourse,
  onDeleteCourse,
  onPlayCourse,
  onExportCourse,
  onResumeCourse,
  onPlaySingle,
}: Props) {
  const [editing, setEditing] = useState<Course | null>(null)
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [holeIds, setHoleIds] = useState<string[]>([])
  const [selectedHoleId, setSelectedHoleId] = useState('')
  const [error, setError] = useState('')
  const holesById = useMemo(() => new Map(holes.map((hole) => [hole.id, hole])), [holes])

  const beginCreate = () => {
    setEditing(null)
    setCreating(true)
    setName('')
    setHoleIds([])
    setSelectedHoleId('')
    setError('')
  }

  const beginEdit = (course: Course) => {
    setEditing(course)
    setCreating(true)
    setName(course.name)
    setHoleIds(course.holeIds.filter((id) => holesById.has(id)))
    setSelectedHoleId('')
    setError('')
  }

  const addHole = () => {
    if (!selectedHoleId || holeIds.includes(selectedHoleId)) return
    setHoleIds((current) => [...current, selectedHoleId])
    setSelectedHoleId('')
  }

  const moveHole = (index: number, direction: -1 | 1) => {
    const target = index + direction
    if (target < 0 || target >= holeIds.length) return
    setHoleIds((current) => {
      const changed = [...current]
      ;[changed[index], changed[target]] = [changed[target], changed[index]]
      return changed
    })
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const cleanName = name.trim()
    if (!cleanName) {
      setError('Enter a course name.')
      return
    }
    if (!holeIds.length) {
      setError('Add at least one hole to the course.')
      return
    }
    const now = new Date().toISOString()
    onSaveCourse({
      id: editing?.id ?? crypto.randomUUID(),
      name: cleanName,
      holeIds,
      createdAt: editing?.createdAt ?? now,
      updatedAt: now,
    })
    setCreating(false)
  }

  const availableHoles = holes.filter((hole) => !holeIds.includes(hole.id))

  return (
    <>
      <AppHeader
        activeView="courses"
        saveStatus={saveStatus}
        onNavigate={onNavigate}
        onNewHole={onNewHole}
        onImport={onImport}
        onExport={onExport}
      />
      <main className="library-page page-width">
        <div className="section-heading">
          <div><span className="eyebrow">Hole playlists</span><h1>Courses</h1><p>Arrange saved holes into a course, then play them in order with a running scorecard.</p></div>
          <div className="section-heading-actions"><button className="text-button" onClick={onImport}>Import course</button><button className="button ghost" onClick={onPlaySingle}>Play single hole</button><button className="button primary" onClick={beginCreate} disabled={!holes.length}>＋ Build course</button></div>
        </div>

        {activeCourseRound && (
          <section className="resume-banner">
            <div><span className="eyebrow">Round in progress</span><h2>{activeCourseRound.courseName}</h2><p>Hole {activeCourseRound.currentHoleIndex + 1} of {activeCourseRound.holes.length}</p></div>
            <button className="button accent" onClick={onResumeCourse}>Resume round →</button>
          </section>
        )}

        {creating && (
          <section className="course-editor panel">
            <div className="panel-title-row">
              <div><span className="eyebrow">{editing ? 'Edit playlist' : 'New playlist'}</span><h2>{editing ? editing.name : 'Build a course'}</h2></div>
              <button className="text-button" onClick={() => setCreating(false)}>Cancel</button>
            </div>
            <form onSubmit={submit}>
              <label className="field"><span>Course name</span><input value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Saturday Back Nine" autoFocus /></label>
              <div className="course-add-hole">
                <label className="field"><span>Add a saved hole</span><select value={selectedHoleId} onChange={(event) => setSelectedHoleId(event.target.value)}><option value="">Choose a hole…</option>{availableHoles.map((hole) => <option key={hole.id} value={hole.id}>Hole {hole.holeNumber} — {hole.name} (Par {hole.par})</option>)}</select></label>
                <button className="button ghost" type="button" onClick={addHole} disabled={!selectedHoleId}>Add hole</button>
              </div>
              <div className="course-order">
                <div className="course-order-heading"><span>Play order</span><small>{holeIds.length} hole{holeIds.length === 1 ? '' : 's'}</small></div>
                {holeIds.length ? holeIds.map((holeId, index) => {
                  const hole = holesById.get(holeId)!
                  return (
                    <div className="course-order-row" key={holeId}>
                      <span className="order-number">{index + 1}</span>
                      <img src={hole.imageData} alt="" />
                      <span><strong>{hole.name}</strong><small>Hole {hole.holeNumber} · Par {hole.par} · {Math.round(hole.distanceYards)} yd</small></span>
                      <div className="order-tools">
                        <button type="button" onClick={() => moveHole(index, -1)} disabled={index === 0} aria-label={`Move ${hole.name} up`}>↑</button>
                        <button type="button" onClick={() => moveHole(index, 1)} disabled={index === holeIds.length - 1} aria-label={`Move ${hole.name} down`}>↓</button>
                        <button type="button" className="danger" onClick={() => setHoleIds((current) => current.filter((id) => id !== holeId))} aria-label={`Remove ${hole.name}`}>×</button>
                      </div>
                    </div>
                  )
                }) : <div className="course-order-empty">Choose saved holes above. You can reorder them at any time.</div>}
              </div>
              {error && <p className="error-message">{error}</p>}
              <button className="button accent full" type="submit">Save course</button>
            </form>
          </section>
        )}

        {!holes.length ? (
          <section className="library-empty panel"><h2>Create holes first</h2><p>A course is an ordered playlist of your saved hole maps.</p><button className="button primary" onClick={onNewHole}>Create first hole</button></section>
        ) : courses.length ? (
          <section className="course-card-grid">
            {courses.map((course) => {
              const courseHoles = course.holeIds.map((id) => holesById.get(id)).filter((hole): hole is Hole => Boolean(hole))
              const totalPar = courseHoles.reduce((sum, hole) => sum + hole.par, 0)
              return (
                <article className="course-card" key={course.id}>
                  <div className="course-card-images">{courseHoles.slice(0, 3).map((hole) => <img src={hole.imageData} alt="" key={hole.id} />)}{!courseHoles.length && <div />}</div>
                  <div className="course-card-body">
                    <span className="eyebrow">Saved course</span><h2>{course.name}</h2>
                    <p>{courseHoles.length} hole{courseHoles.length === 1 ? '' : 's'} · Par {totalPar}</p>
                    <ol>{courseHoles.slice(0, 5).map((hole, index) => <li key={hole.id}><b>{index + 1}</b><span>{hole.name}</span><small>Par {hole.par}</small></li>)}</ol>
                    {courseHoles.length > 5 && <small className="more-holes">+ {courseHoles.length - 5} more</small>}
                    <div className="course-card-actions"><button className="button primary" onClick={() => onPlayCourse(course)} disabled={!courseHoles.length}>Play course →</button><button className="text-button" onClick={() => onExportCourse(course)}>Export</button><button className="text-button" onClick={() => beginEdit(course)}>Edit</button><button className="text-button danger" onClick={() => onDeleteCourse(course)}>Delete</button></div>
                  </div>
                </article>
              )
            })}
          </section>
        ) : !creating ? (
          <section className="library-empty panel"><span className="eyebrow">No playlists yet</span><h2>Turn your holes into a round</h2><p>Create a course once and reuse it every time you play.</p><button className="button primary" onClick={beginCreate}>Build your first course</button></section>
        ) : null}
      </main>
    </>
  )
}
