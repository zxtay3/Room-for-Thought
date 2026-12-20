import { blocksDoor } from './doorClearance'
import type { Opening } from './openings'
import { furnitureDimensions } from './furniture'
import type { FurnitureItem } from './furniture'
import type { FurnitureKind } from './furniture'
import { furnitureBounds } from './furnitureBounds'

type Axis = [number, number]
const dot = (a: Axis, b: Axis) => a[0] * b[0] + a[1] * b[1]

function axes(item: FurnitureItem): [Axis, Axis] {
  const angle = item.rotation * Math.PI / 180
  return [[Math.cos(angle), -Math.sin(angle)], [Math.sin(angle), Math.cos(angle)]]
}

// SAT on the actual rotated tabletop footprints. Touching edges are allowed.
export function overlaps(a: FurnitureItem, b: FurnitureItem): boolean {
  const sizeA = furnitureDimensions(a)
  const sizeB = furnitureDimensions(b)
  const aa = axes(a)
  const bb = axes(b)
  const delta: Axis = [b.x - a.x, b.z - a.z]
  return [...aa, ...bb].every((axis) => {
    const radiusA = sizeA.width / 2 * Math.abs(dot(aa[0], axis))
      + sizeA.depth / 2 * Math.abs(dot(aa[1], axis))
    const radiusB = sizeB.width / 2 * Math.abs(dot(bb[0], axis))
      + sizeB.depth / 2 * Math.abs(dot(bb[1], axis))
    return Math.abs(dot(delta, axis)) < radiusA + radiusB - 1e-9
  })
}

export function hasOverlaps(items: FurnitureItem[]): boolean {
  return items.some((item, index) => items.slice(index + 1).some((other) => overlaps(item, other)))
}

// A finite 10 cm search, including boundary positions, near the centre first.
// Failure means no candidate was found, not proof that all possible layouts fail.
function coordinates(limit: number): number[] {
  const values = new Set([0, -limit, limit])
  for (let i = 1; i <= Math.min(Math.floor(limit * 10), 200); i++) {
    values.add(i / 10)
    values.add(-i / 10)
  }
  return [...values].sort((a, b) => Math.abs(a) - Math.abs(b))
}

export function findFreeFurniture(width: number, length: number, items: FurnitureItem[], id: string, kind: FurnitureKind, openings: Opening[] = []): FurnitureItem | null {
  for (const rotation of [0, 90]) {
    const bounds = furnitureBounds(width, length, rotation, kind)
    if (!bounds.fits) continue
    const xs = coordinates(bounds.maxX)
    const zs = coordinates(bounds.maxZ)
    for (const z of zs) for (const x of xs) {
      const candidate: FurnitureItem = { id, kind, x, z, rotation }
      if (!blocksDoor(candidate,openings,length,width) && items.every((other) => !overlaps(candidate, other))) return candidate
    }
  }
  return null
}

// Keep the source orientation and choose the closest valid sampled position.
// Include the source axes and room edges alongside the existing 10 cm grid.
export function findDuplicatePosition(width: number, length: number, items: FurnitureItem[], source: FurnitureItem, id: string, openings: Opening[] = []): FurnitureItem | null {
  const bounds = furnitureBounds(width, length, source.rotation, source.kind, furnitureDimensions(source))
  if (!bounds.fits) return null
  const xs = [...new Set([...coordinates(bounds.maxX), source.x])].filter(x => Math.abs(x) <= bounds.maxX)
  const zs = [...new Set([...coordinates(bounds.maxZ), source.z])].filter(z => Math.abs(z) <= bounds.maxZ)
  const positions = xs.flatMap(x => zs.map(z => ({x,z})))
  const distance = (position: {x:number;z:number}) => (position.x-source.x)**2 + (position.z-source.z)**2
  positions.sort((a,b) => distance(a)-distance(b))
  for (const position of positions) {
    const candidate = {...source,...position,id}
    if (!blocksDoor(candidate,openings,length,width) && items.every(other => !overlaps(candidate,other))) return candidate
  }
  return null
}
