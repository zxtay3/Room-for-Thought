import { blocksDoor } from './doorClearance'
import type { Opening } from './openings'
import { furnitureDimensions } from './furniture'
import type { FurnitureItem } from './furniture'
import { furnitureBounds } from './furnitureBounds'
import { overlaps } from './collision'
export function validPlacement(item: FurnitureItem, furniture: FurnitureItem[], width: number, length: number, openings: Opening[] = []) {
  if (![item.x, item.z, item.rotation].every(Number.isFinite)) return false
  const b = furnitureBounds(width, length, item.rotation, item.kind, furnitureDimensions(item))
  return b.fits && Math.abs(item.x) <= b.maxX + 1e-9 && Math.abs(item.z) <= b.maxZ + 1e-9
    && !blocksDoor(item,openings,length,width)
    && furniture.every(other => other.id === item.id || !overlaps(item, other))
}
