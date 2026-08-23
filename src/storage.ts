import {
  emptyAppData,
  PLAYER_COLORS,
  type AppData,
  type Course,
  type CourseRound,
  type Hole,
  type LocalPlayer,
  type Round,
  type Shot,
} from './types'

const DB_NAME = 'fairway-plot'
const STORE_NAME = 'app-data'
const STATE_KEY = 'state'

type LegacyPlayer = Omit<LocalPlayer, 'puttingStrokes'> & { puttingStrokes?: number }

type LegacyRound = Omit<Round, 'players' | 'activePlayerId'> & {
  players?: LegacyPlayer[]
  activePlayerId?: string
  shots?: Shot[]
}

const normalizeRound = (round: LegacyRound): Round => {
  if (Array.isArray(round.players) && round.players.length) {
    const players = round.players.map((player, index) => ({
      ...player,
      color: player.color || PLAYER_COLORS[index % PLAYER_COLORS.length],
      shots: Array.isArray(player.shots) ? player.shots : [],
      puttingStrokes: Number.isInteger(player.puttingStrokes) && player.puttingStrokes! >= 0 ? player.puttingStrokes! : 0,
    }))
    return {
      ...round,
      players,
      activePlayerId: players.some((player) => player.id === round.activePlayerId)
        ? round.activePlayerId!
        : players[0].id,
    }
  }

  const player: LocalPlayer = {
    id: crypto.randomUUID(),
    name: 'Player 1',
    color: PLAYER_COLORS[0],
    shots: Array.isArray(round.shots) ? round.shots : [],
    puttingStrokes: 0,
  }
  const { shots: _legacyShots, ...rest } = round
  return { ...rest, players: [player], activePlayerId: player.id }
}

const normalizeAppData = (value: unknown): AppData => {
  const parsed = value as Partial<AppData> & {
    rounds?: LegacyRound[]
    courses?: Course[]
    courseRounds?: CourseRound[]
  }
  if (!parsed || !Array.isArray(parsed.holes) || !Array.isArray(parsed.rounds)) return emptyAppData
  return {
    version: 3,
    holes: parsed.holes,
    rounds: parsed.rounds.map(normalizeRound),
    courses: Array.isArray(parsed.courses)
      ? parsed.courses.filter((course) => course && typeof course.id === 'string' && Array.isArray(course.holeIds))
      : [],
    courseRounds: Array.isArray(parsed.courseRounds)
      ? parsed.courseRounds.filter((courseRound) => (
        courseRound
        && typeof courseRound.id === 'string'
        && Array.isArray(courseRound.holes)
        && Array.isArray(courseRound.roundIds)
      ))
      : [],
    activeHoleId: parsed.activeHoleId ?? null,
    activeRoundId: parsed.activeRoundId ?? null,
    activeCourseRoundId: parsed.activeCourseRoundId ?? null,
  }
}

let databasePromise: Promise<IDBDatabase> | null = null

const openDatabase = (): Promise<IDBDatabase> => {
  if (databasePromise) return databasePromise

  databasePromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) {
        request.result.createObjectStore(STORE_NAME)
      }
    }
    request.onsuccess = () => {
      const database = request.result
      database.onversionchange = () => {
        database.close()
        databasePromise = null
      }
      resolve(database)
    }
    request.onerror = () => {
      databasePromise = null
      reject(request.error)
    }
  })

  return databasePromise
}

export const loadAppData = async (): Promise<AppData> => {
  const database = await openDatabase()
  return await new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readonly')
    const request = transaction.objectStore(STORE_NAME).get(STATE_KEY)
    request.onsuccess = () => resolve(normalizeAppData(request.result))
    request.onerror = () => reject(request.error)
    transaction.onabort = () => reject(transaction.error)
  })
}

export const saveAppData = async (data: AppData): Promise<void> => {
  const database = await openDatabase()
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readwrite')
    transaction.objectStore(STORE_NAME).put(data, STATE_KEY)
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error)
    transaction.onabort = () => reject(transaction.error)
  })
}

export const exportAppData = (data: AppData) => {
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = `fairway-plot-backup-${new Date().toISOString().slice(0, 10)}.json`
  link.click()
  URL.revokeObjectURL(link.href)
}

export type CourseBundle = {
  kind: 'fairway-plot-course'
  version: 1
  exportedAt: string
  course: Course
  holes: Hole[]
}

export type ImportPayload =
  | { kind: 'app'; data: AppData }
  | { kind: 'course'; data: CourseBundle }

export const exportCourse = (course: Course, allHoles: Hole[]) => {
  const holesById = new Map(allHoles.map((hole) => [hole.id, hole]))
  const holes = course.holeIds.map((id) => holesById.get(id)).filter((hole): hole is Hole => Boolean(hole))
  if (!holes.length) throw new Error('This course has no saved holes to export.')
  const bundle: CourseBundle = {
    kind: 'fairway-plot-course',
    version: 1,
    exportedAt: new Date().toISOString(),
    course: { ...course, holeIds: holes.map((hole) => hole.id) },
    holes,
  }
  const safeName = course.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'course'
  const blob = new Blob([JSON.stringify(bundle)], { type: 'application/json' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = `fairway-plot-course-${safeName}.json`
  link.click()
  URL.revokeObjectURL(link.href)
}

export const readImportFile = async (file: File): Promise<ImportPayload> => {
  const parsed = JSON.parse(await file.text()) as Partial<Omit<AppData, 'version'>> & Partial<CourseBundle> & { version?: number }
  if (parsed.kind === 'fairway-plot-course') {
    const course = parsed.course as Course | undefined
    const holes = parsed.holes as Hole[] | undefined
    if (parsed.version !== 1 || !course || typeof course.id !== 'string' || typeof course.name !== 'string' || !Array.isArray(course.holeIds) || !Array.isArray(holes)) {
      throw new Error('This is not a valid Fairway Plot course file.')
    }
    const holesById = new Map(holes.filter((hole) => hole && typeof hole.id === 'string').map((hole) => [hole.id, hole]))
    const orderedHoles = course.holeIds.map((id) => holesById.get(id)).filter((hole): hole is Hole => Boolean(hole))
    if (!orderedHoles.length || orderedHoles.length !== course.holeIds.length) {
      throw new Error('This course file is missing one or more hole maps.')
    }
    return { kind: 'course', data: { kind: 'fairway-plot-course', version: 1, exportedAt: parsed.exportedAt ?? new Date().toISOString(), course, holes: orderedHoles } }
  }
  if ((parsed.version !== 1 && parsed.version !== 2 && parsed.version !== 3) || !Array.isArray(parsed.holes) || !Array.isArray(parsed.rounds)) {
    throw new Error('This is not a valid Fairway Plot backup.')
  }
  return { kind: 'app', data: normalizeAppData(parsed) }
}

export const prepareImage = (file: File): Promise<{
  data: string
  width: number
  height: number
}> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('The image could not be read.'))
    reader.onload = () => {
      const image = new Image()
      image.onerror = () => reject(new Error('The selected file is not a usable image.'))
      image.onload = () => {
        const maxSide = 1800
        const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight))
        const width = Math.round(image.naturalWidth * scale)
        const height = Math.round(image.naturalHeight * scale)
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        canvas.getContext('2d')!.drawImage(image, 0, 0, width, height)
        resolve({ data: canvas.toDataURL('image/jpeg', 0.88), width, height })
      }
      image.src = String(reader.result)
    }
    reader.readAsDataURL(file)
  })
