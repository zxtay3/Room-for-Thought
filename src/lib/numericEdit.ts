import { blocksDoor } from './doorClearance'
import type { Opening } from './openings'
import { furnitureDimensions, validDimensions } from './furniture'
import type { FurnitureItem } from './furniture'
import { validPlacement } from './placement'
export type FurnitureField = 'width' | 'depth' | 'height' | 'x' | 'z' | 'rotation'

export function parseNumericDraft(text: string, min: number, max: number): number | string {
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(text.trim())) return 'Enter a valid decimal number.'
  const value = Number(text)
  if (!Number.isFinite(value) || value < min || value > max) return `Enter a value between ${min} and ${max}.`
  return value
}

export function numericFurnitureEdit(item: FurnitureItem, field: FurnitureField, value: number, items: FurnitureItem[], width: number, length: number, openings: Opening[] = []): FurnitureItem | string {
  if (!Number.isFinite(value)) return 'Enter a finite number.'
  let next: FurnitureItem
  if (field === 'width' || field === 'depth' || field === 'height') {
    const dimensions = {...furnitureDimensions(item),[field]:value}
    if (!validDimensions(item.kind,dimensions)) return 'That furniture size is outside the supported range.'
    next = {...item,dimensions}
  } else {
    if (field === 'rotation' && (value < 0 || value > 360)) return 'Rotation must be between 0 and 360 degrees.'
    next = {...item,[field]:value}
  }
  if (blocksDoor(next,openings,length,width)) return 'This would block the door.'
  if (!validPlacement(next,items,width,length)) return 'That value would cross a wall or overlap furniture.'
  return next
}
