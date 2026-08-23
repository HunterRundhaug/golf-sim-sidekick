import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { angleBetween, currentBall, pinWorld, radiansToDegrees, worldToImage } from '../math'
import type { Hole, LocalPlayer, Point, Shot } from '../types'

type Props = {
  hole: Hole
  shots: Shot[]
  players: LocalPlayer[]
  activePlayerId: string
  activePlayerName: string
  totalStrokes: number
  scoreToPar: string
  remainingYards: number
  aimOrigin: Point
  aimAngle: number
  showGrid: boolean
  onAimChange: (angle: number) => void
}

export default function CourseBoard({
  hole,
  shots,
  players,
  activePlayerId,
  activePlayerName,
  totalStrokes,
  scoreToPar,
  remainingYards,
  aimOrigin,
  aimAngle,
  showGrid,
  onAimChange,
}: Props) {
  const svgRef = useRef<SVGSVGElement>(null)
  const [dragging, setDragging] = useState(false)
  const [animatedShotId, setAnimatedShotId] = useState<string | null>(null)
  const knownShotIds = useRef(new Set(shots.map((shot) => shot.id)))
  const knownPlayerId = useRef(activePlayerId)
  const originImage = worldToImage(hole, aimOrigin)
  const aimLengthYards = Math.max(45, Math.min(100, hole.distanceYards * 0.28))
  const aimEnd = worldToImage(hole, {
    x: aimOrigin.x + Math.cos(aimAngle) * aimLengthYards,
    y: aimOrigin.y + Math.sin(aimAngle) * aimLengthYards,
  })
  const pin = pinWorld(hole)
  const gridSize = 25 / hole.yardsPerPixel
  const activePlayerColor = players.find((player) => player.id === activePlayerId)?.color ?? '#cfff32'

  useEffect(() => {
    if (knownPlayerId.current !== activePlayerId) {
      knownPlayerId.current = activePlayerId
      knownShotIds.current = new Set(shots.map((shot) => shot.id))
      setAnimatedShotId(null)
      return
    }
    const addedShot = shots.find((shot) => !knownShotIds.current.has(shot.id))
    knownShotIds.current = new Set(shots.map((shot) => shot.id))
    if (!addedShot) return
    setAnimatedShotId(addedShot.id)
    const timeout = window.setTimeout(() => setAnimatedShotId(null), 850)
    return () => window.clearTimeout(timeout)
  }, [activePlayerId, shots])

  const eventPoint = (event: PointerEvent<SVGSVGElement>): Point | null => {
    const svg = svgRef.current
    const matrix = svg?.getScreenCTM()
    if (!svg || !matrix) return null
    const point = svg.createSVGPoint()
    point.x = event.clientX
    point.y = event.clientY
    return point.matrixTransform(matrix.inverse())
  }

  const updateAim = (event: PointerEvent<SVGSVGElement>) => {
    const point = eventPoint(event)
    if (!point) return
    const worldPoint = {
      x: (point.x - hole.teeImage.x) * hole.yardsPerPixel,
      y: (point.y - hole.teeImage.y) * hole.yardsPerPixel,
    }
    if (Math.hypot(worldPoint.x - aimOrigin.x, worldPoint.y - aimOrigin.y) > 2) {
      onAimChange(angleBetween(aimOrigin, worldPoint))
    }
  }

  return (
    <div className="course-board-shell">
      <div className="course-hud" style={{ '--active-player-color': activePlayerColor } as CSSProperties}>
        <div className="course-hud-player"><i /><span><small>Active player</small><strong>{activePlayerName}</strong></span></div>
        <div className="course-hud-stat"><small>Total</small><strong>{totalStrokes}</strong><span>strokes</span></div>
        <div className="course-hud-stat score"><small>Score</small><strong>{scoreToPar}</strong><span>to par</span></div>
        <div className="course-hud-stat primary"><small>To pin</small><strong>{Math.round(remainingYards)}</strong><span>yards</span></div>
      </div>
      <svg
        ref={svgRef}
        className="course-board"
        viewBox={`0 0 ${hole.imageWidth} ${hole.imageHeight}`}
        role="img"
        aria-label={`${hole.name} shot map. Drag on the map to adjust aim.`}
        onPointerDown={(event) => {
          setDragging(true)
          event.currentTarget.setPointerCapture(event.pointerId)
          updateAim(event)
        }}
        onPointerMove={(event) => dragging && updateAim(event)}
        onPointerUp={() => setDragging(false)}
        onPointerCancel={() => setDragging(false)}
      >
        <defs>
          <pattern id="yard-grid" width={gridSize} height={gridSize} patternUnits="userSpaceOnUse">
            <path d={`M ${gridSize} 0 L 0 0 0 ${gridSize}`} className="grid-line" />
          </pattern>
          <marker id="aim-arrow" markerWidth="8" markerHeight="8" refX="5" refY="3" orient="auto">
            <path d="M0,0 L0,6 L6,3 z" className="aim-arrow-head" />
          </marker>
          <filter id="marker-shadow" x="-50%" y="-50%" width="200%" height="200%">
            <feDropShadow dx="0" dy="2" stdDeviation="2" floodOpacity=".45" />
          </filter>
        </defs>

        <image href={hole.imageData} width={hole.imageWidth} height={hole.imageHeight} />
        <rect width={hole.imageWidth} height={hole.imageHeight} className="image-shade" />
        {showGrid && <rect width={hole.imageWidth} height={hole.imageHeight} fill="url(#yard-grid)" />}

        <g className="tee-reference" transform={`translate(${hole.teeImage.x} ${hole.teeImage.y})`}>
          <circle r="18" />
          <line x1="-11" y1="0" x2="11" y2="0" />
          <text x="24" y="3">TEE</text>
        </g>

        {players.filter((player) => player.id !== activePlayerId).map((player) => {
          const playerBall = worldToImage(hole, currentBall(player.shots))
          const label = player.name.trim().split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase() || 'P'
          return (
            <g key={player.id} className="other-player-layer">
              {player.shots.map((shot) => {
                const start = worldToImage(hole, shot.start)
                const end = worldToImage(hole, shot.end)
                return <line key={shot.id} x1={start.x} y1={start.y} x2={end.x} y2={end.y} className="other-player-path" style={{ stroke: player.color }} />
              })}
              <circle cx={playerBall.x} cy={playerBall.y} r="13" className="other-player-marker" style={{ fill: player.color }} filter="url(#marker-shadow)" />
              <text x={playerBall.x} y={playerBall.y + 1} className="other-player-label">{label}</text>
            </g>
          )
        })}

        {shots.map((shot) => {
          const start = worldToImage(hole, shot.start)
          const end = worldToImage(hole, shot.end)
          const intended = worldToImage(hole, {
            x: shot.start.x + Math.cos(shot.aimAngle) * shot.forwardYards,
            y: shot.start.y + Math.sin(shot.aimAngle) * shot.forwardYards,
          })
          return (
            <g key={shot.id} className={shot.id === animatedShotId ? 'latest-shot' : undefined}>
              <line x1={start.x} y1={start.y} x2={intended.x} y2={intended.y} className="historic-aim" />
              <line x1={start.x} y1={start.y} x2={end.x} y2={end.y} className="shot-path" />
              <circle cx={end.x} cy={end.y} r="13" className="shot-marker" style={{ stroke: activePlayerColor }} filter="url(#marker-shadow)" />
              <text x={end.x} y={end.y + 1} className="shot-number" style={{ fill: activePlayerColor }}>{shot.number}</text>
            </g>
          )
        })}

        <g className="pin-marker" transform={`translate(${hole.pinImage.x} ${hole.pinImage.y})`} filter="url(#marker-shadow)">
          <line x1="0" y1="5" x2="0" y2="-34" />
          <path d="M 2 -34 L 28 -25 L 2 -16 Z" />
          <circle cy="6" r="7" />
          <text x="13" y="11">PIN</text>
        </g>

        <line
          x1={originImage.x}
          y1={originImage.y}
          x2={aimEnd.x}
          y2={aimEnd.y}
          className="active-aim"
          markerEnd="url(#aim-arrow)"
        />
        <g key={`current-ball-${shots[shots.length - 1]?.id ?? 'tee'}`} className={shots[shots.length - 1]?.id === animatedShotId ? 'current-ball-arrival' : undefined}>
          <circle cx={originImage.x} cy={originImage.y} r="10" className="current-ball-halo" style={{ stroke: activePlayerColor }} />
          <circle cx={originImage.x} cy={originImage.y} r="5" className="current-ball" style={{ fill: activePlayerColor }} />
        </g>
      </svg>
      <div className="map-hint">Drag anywhere to aim · {Math.round(radiansToDegrees(aimAngle))}°</div>
      <div className="map-scale">Grid: 25 yd</div>
      <span className="sr-only">Pin is {Math.round(Math.hypot(pin.x - aimOrigin.x, pin.y - aimOrigin.y))} yards away.</span>
    </div>
  )
}
