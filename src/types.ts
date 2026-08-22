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

export type AppData = {
  version: 2
  holes: Hole[]
  rounds: Round[]
  activeHoleId: string | null
  activeRoundId: string | null
}

export const emptyAppData: AppData = {
  version: 2,
  holes: [],
  rounds: [],
  activeHoleId: null,
  activeRoundId: null,
}

export const PLAYER_COLORS = ['#cfff32', '#49d9ff', '#ff6238', '#b88cff'] as const
