import type { Hole, Point, Shot } from './types'

export const distance = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y)

export const angleBetween = (from: Point, to: Point) =>
  Math.atan2(to.y - from.y, to.x - from.x)

export const pointFromShot = (
  start: Point,
  aimAngle: number,
  forwardYards: number,
  sidewaysYards: number,
): Point => {
  const forward = { x: Math.cos(aimAngle), y: Math.sin(aimAngle) }
  const right = { x: -forward.y, y: forward.x }
  return {
    x: start.x + forwardYards * forward.x + sidewaysYards * right.x,
    y: start.y + forwardYards * forward.y + sidewaysYards * right.y,
  }
}

export const pinWorld = (hole: Hole): Point => ({
  x: (hole.pinImage.x - hole.teeImage.x) * hole.yardsPerPixel,
  y: (hole.pinImage.y - hole.teeImage.y) * hole.yardsPerPixel,
})

export const worldToImage = (hole: Hole, point: Point): Point => ({
  x: hole.teeImage.x + point.x / hole.yardsPerPixel,
  y: hole.teeImage.y + point.y / hole.yardsPerPixel,
})

export const imageToWorld = (hole: Hole, point: Point): Point => ({
  x: (point.x - hole.teeImage.x) * hole.yardsPerPixel,
  y: (point.y - hole.teeImage.y) * hole.yardsPerPixel,
})

export const currentBall = (shots: Shot[]): Point =>
  shots.length ? shots[shots.length - 1].end : { x: 0, y: 0 }

export const recalculateShots = (shots: Shot[]): Shot[] => {
  let start: Point = { x: 0, y: 0 }
  return shots.map((shot, index) => {
    const end = pointFromShot(
      start,
      shot.aimAngle,
      shot.forwardYards,
      shot.sidewaysYards,
    )
    const recalculated = { ...shot, number: index + 1, start, end }
    start = end
    return recalculated
  })
}

export const radiansToDegrees = (radians: number) =>
  ((radians * 180) / Math.PI + 360) % 360
