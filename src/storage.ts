import { emptyAppData, PLAYER_COLORS, type AppData, type LocalPlayer, type Round, type Shot } from './types'

const DB_NAME = 'fairway-plot'
const STORE_NAME = 'app-data'
const STATE_KEY = 'state'

type LegacyRound = Omit<Round, 'players' | 'activePlayerId'> & {
  players?: LocalPlayer[]
  activePlayerId?: string
  shots?: Shot[]
}

const normalizeRound = (round: LegacyRound): Round => {
  if (Array.isArray(round.players) && round.players.length) {
    const players = round.players.map((player, index) => ({
      ...player,
      color: player.color || PLAYER_COLORS[index % PLAYER_COLORS.length],
      shots: Array.isArray(player.shots) ? player.shots : [],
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
  }
  const { shots: _legacyShots, ...rest } = round
  return { ...rest, players: [player], activePlayerId: player.id }
}

const normalizeAppData = (value: unknown): AppData => {
  const parsed = value as Partial<AppData> & { rounds?: LegacyRound[] }
  if (!parsed || !Array.isArray(parsed.holes) || !Array.isArray(parsed.rounds)) return emptyAppData
  return {
    version: 2,
    holes: parsed.holes,
    rounds: parsed.rounds.map(normalizeRound),
    activeHoleId: parsed.activeHoleId ?? null,
    activeRoundId: parsed.activeRoundId ?? null,
  }
}

const openDatabase = (): Promise<IDBDatabase> =>
  new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) {
        request.result.createObjectStore(STORE_NAME)
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })

export const loadAppData = async (): Promise<AppData> => {
  try {
    const database = await openDatabase()
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, 'readonly')
      const request = transaction.objectStore(STORE_NAME).get(STATE_KEY)
      request.onsuccess = () => resolve(normalizeAppData(request.result))
      request.onerror = () => reject(request.error)
      transaction.oncomplete = () => database.close()
    })
  } catch {
    return emptyAppData
  }
}

export const saveAppData = async (data: AppData): Promise<void> => {
  const database = await openDatabase()
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readwrite')
    transaction.objectStore(STORE_NAME).put(data, STATE_KEY)
    transaction.oncomplete = () => {
      database.close()
      resolve()
    }
    transaction.onerror = () => reject(transaction.error)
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

export const readBackup = async (file: File): Promise<AppData> => {
  const parsed = JSON.parse(await file.text()) as Partial<Omit<AppData, 'version'>> & { version?: number }
  if ((parsed.version !== 1 && parsed.version !== 2) || !Array.isArray(parsed.holes) || !Array.isArray(parsed.rounds)) {
    throw new Error('This is not a valid Fairway Plot backup.')
  }
  return normalizeAppData(parsed)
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
