export type Point = { x: number; y: number }

export type Hole = {
  id: string
  name: string
  holeNumber: number
  par: number
  imageData: string
  imageWidth: number
  imageHeight: number
  teeImage: Point
  pinImage: Point
  distanceYards: number
  yardsPerPixel: number
  teeAimAngle: number
  createdAt: string
  updatedAt: string
}

export type Shot = {
  id: string
  number: number
  start: Point
  end: Point
  aimAngle: number
  forwardYards: number
  sidewaysYards: number
}

export type LocalPlayer = {
  id: string
  name: string
  color: string
  shots: Shot[]
  puttingStrokes: number
}

export type Round = {
  id: string
  holeId: string
  players: LocalPlayer[]
  activePlayerId: string
  startedAt: string
  updatedAt: string
  completedAt?: string
}

export type Course = {
  id: string
  name: string
  holeIds: string[]
  createdAt: string
  updatedAt: string
}

export type CourseHoleSnapshot = {
  holeId: string
  name: string
  holeNumber: number
  par: number
}

export type CourseRound = {
  id: string
  courseId: string
  courseName: string
  holes: CourseHoleSnapshot[]
  roundIds: string[]
  currentHoleIndex: number
  status: 'active' | 'paused' | 'completed' | 'abandoned'
  startedAt: string
  updatedAt: string
  completedAt?: string
}

export type AppData = {
  version: 3
  holes: Hole[]
  rounds: Round[]
  courses: Course[]
  courseRounds: CourseRound[]
  activeHoleId: string | null
  activeRoundId: string | null
  activeCourseRoundId: string | null
}

export const emptyAppData: AppData = {
  version: 3,
  holes: [],
  rounds: [],
  courses: [],
  courseRounds: [],
  activeHoleId: null,
  activeRoundId: null,
  activeCourseRoundId: null,
}

export const PLAYER_COLORS = ['#cfff32', '#49d9ff', '#ff6238', '#b88cff'] as const
