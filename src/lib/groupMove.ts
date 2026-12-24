import type { FurnitureItem } from './furniture'
import type { Opening } from './openings'
import { validPlacement } from './placement'

// Translate a selection atomically. Check against final positions, not the old
// positions of other selected items, so touching arrangements can move together.
export function translateFurniture(items: FurnitureItem[], ids: string[], dx: number, dz: number,
  width: number, length: number, openings: Opening[] = []): FurnitureItem[] | null {
  const selected = new Set(ids)
  if (!selected.size || !Number.isFinite(dx) || !Number.isFinite(dz)
    || ids.some(id => !items.some(item => item.id === id))) return null
  const next = items.map(item => selected.has(item.id) ? {...item,x:item.x+dx,z:item.z+dz} : item)
  return next.every(item => !selected.has(item.id) || validPlacement(item,next,width,length,openings)) ? next : null
}
