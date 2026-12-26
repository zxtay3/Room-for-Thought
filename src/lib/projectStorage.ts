import { layoutError, withLayout } from './multiRooms'
import type { Layout } from './multiRooms'
import { parseRoomName } from './roomNames'
import { furnitureDimensions, validDimensions, isFurnitureKind, validFurnitureColour } from './furniture'
import type { FurnitureDimensions } from './furniture'
import { defaultLighting, parseLighting } from './lighting'
import type { Lighting } from './lighting'
import { defaultFinishes, parseFinishes } from './finishes'
import type { Finishes } from './finishes'
import { openingError } from './openings'
import type { Opening } from './openings'
import { hasOverlaps } from './collision'
import { furnitureBounds } from './furnitureBounds'
import type { FurnitureItem } from './furniture'

export const PROJECT_KEY = 'interior-design-project'

export type Project = {
  version: 10 | 11
  layout?: Layout
  adjacent?: {name?:string; width:number; furniture:FurnitureItem[]; finishes:Finishes; openings:Opening[]; connection:Opening}
  room: { name?: string; width: number; length: number; height: number }
  lighting: Lighting
  finishes: Finishes
  openings: Opening[]
  furniture: FurnitureItem[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

export function parseProject(text: string): Project {
  const value: unknown = JSON.parse(text)
  if (isRecord(value) && value.version===11) {
    if(!isRecord(value.layout)||!Array.isArray(value.layout.rooms)||!Array.isArray(value.layout.connections)||!value.layout.rooms.length)throw new Error('Invalid room layout.')
    const base=parseProject(JSON.stringify({...value,version:10,adjacent:undefined,layout:undefined}))
    const rooms=value.layout.rooms.map((r:unknown)=>{
      if(!isRecord(r)||typeof r.id!=='string')throw new Error('Invalid room.')
      const parsed=parseProject(JSON.stringify({version:10,room:{name:r.name,width:r.width,length:r.length,height:base.room.height},lighting:base.lighting,finishes:r.finishes,furniture:r.furniture,openings:r.openings}))
      return {id:r.id,name:parsed.room.name,width:parsed.room.width,length:parsed.room.length,finishes:parsed.finishes,furniture:parsed.furniture,openings:parsed.openings}
    })
    const next=withLayout(base,{rooms,connections:value.layout.connections as Layout['connections']})
    const error=layoutError(next)
    if(error)throw new Error(error)
    return next
  }
  if (!isRecord(value) || (value.version !== 1 && value.version !== 2 && value.version !== 3 && value.version !== 4 && value.version !== 5 && value.version !== 6 && value.version !== 7 && value.version !== 8 && value.version !== 9 && value.version !== 10)) {
    throw new Error('This save has an unsupported format.')
  }
  const { room } = value
  if (!isRecord(room)) throw new Error('The saved room is missing.')
  const { width, length, height } = room
  const name=parseRoomName(room.name)
  if (!isNumber(width) || !isNumber(length) || !isNumber(height)
    || width < 1 || width > 10 || length < 1 || height < 2 || height > 4) {
    throw new Error('The saved measurements are outside the supported range.')
  }

  // Upgrade the old single-table save in memory; storage changes only on Save.
  let items: unknown = value.furniture
  if (value.version === 1) {
    if (!isRecord(value.table)) throw new Error('The saved table is missing.')
    items = [{ ...value.table, id: 'table-1', kind: 'table' }]
  }
  if (!Array.isArray(items)) throw new Error('The furniture list is missing.')
  const ids = new Set<string>()
  const furniture: FurnitureItem[] = items.map((item: unknown) => {
    if (!isRecord(item)) throw new Error('Invalid furniture item.')
    const { id, kind, x, z, rotation } = item
    if (typeof id !== 'string' || id.trim() === '' || ids.has(id) || !isFurnitureKind(kind)
      || !isNumber(x) || !isNumber(z) || !isNumber(rotation)
      || rotation < 0 || rotation > 360) {
      throw new Error('Invalid furniture identity or measurements.')
    }
    if (item.colour !== undefined && (kind === 'diningChair' || !validFurnitureColour(item.colour))) {
      throw new Error('Invalid furniture colour.')
    }
    ids.add(id)
    let dimensions: FurnitureDimensions | undefined
    if ((value.version === 6 || value.version === 7 || value.version === 8 || value.version === 9 || value.version === 10) && item.dimensions !== undefined) {
      const d = item.dimensions
      if (!isRecord(d) || !isNumber(d.width) || !isNumber(d.depth) || !isNumber(d.height)) {
        throw new Error('Invalid furniture dimensions.')
      }
      dimensions = {width:d.width,depth:d.depth,height:d.height}
      if (!validDimensions(kind,dimensions)) throw new Error('Furniture dimensions are outside the supported range.')
    }
    const parsedItem: FurnitureItem = {id,kind,x,z,rotation,...(item.colour !== undefined ? {colour:item.colour.toLowerCase()} : {}),...(dimensions ? {dimensions} : {})}
    const bounds = furnitureBounds(width, length, rotation, kind, furnitureDimensions(parsedItem))
    if (!bounds.fits || Math.abs(x) > bounds.maxX + 1e-9
      || Math.abs(z) > bounds.maxZ + 1e-9) {
      throw new Error('Saved furniture extends outside the room.')
    }
    return parsedItem
  })
  if (hasOverlaps(furniture)) throw new Error('Saved furniture overlaps.')
  const openings: Opening[] = value.version >= 3 ? value.openings as Opening[] : []
  if (!Array.isArray(openings) || openings.some(o=>o?.passage!==undefined)) throw new Error('Invalid saved openings.')
  const error = openingError(openings, width, height, length)
  if (error) throw new Error(error)
  const finishes = value.version >= 4 ? parseFinishes(value.finishes) : { ...defaultFinishes }
  const lighting = value.version >= 5 ? parseLighting(value.lighting) : {...defaultLighting}
  let adjacent: Project['adjacent']
  if((value.version===9 || value.version===10) && value.adjacent!==undefined) {
    const a=value.adjacent
    if(!isRecord(a)||!isNumber(a.width)||!isRecord(a.connection))throw new Error('Invalid adjacent room.')
    const connection=a.connection as unknown as Opening
    if(connection.id!=='shared-connecting-door'||connection.kind!=='door'||connection.wall!=='left'
      ||connection.width<.9||connection.height<2)throw new Error('Invalid connecting doorway.')
    if(!Array.isArray(a.openings)||a.openings.some(o=>!isRecord(o)||o.wall==='left'||o.id===connection.id)
      ||openings.some(o=>o.wall==='right'))throw new Error('The shared wall is reserved for the connecting doorway.')
    const second=parseProject(JSON.stringify({version:8,room:{width:a.width,length,height},furniture:a.furniture,
      finishes:a.finishes,lighting,openings:[...a.openings,connection]}))
    adjacent={...(parseRoomName(a.name) ? {name:parseRoomName(a.name)} : {}),width:a.width,furniture:second.furniture,finishes:second.finishes,
      openings:second.openings.filter(o=>o.id!==connection.id),connection:second.openings.find(o=>o.id===connection.id)!}
  }
  return { version: 10, ...(adjacent ? {adjacent} : {}), lighting, finishes, openings:openings.map(o => o.kind === 'door' ? {...o,hingeSide:o.hingeSide ?? 'left'} : o), room: { ...(name ? {name} : {}), width, length, height }, furniture }
}

export function saveProject(storage: Pick<Storage, 'setItem'>, project: Project) {
  const text = JSON.stringify(project)
  parseProject(text)
  storage.setItem(PROJECT_KEY, text)
}

export function loadProject(storage: Pick<Storage, 'getItem'>): Project | null {
  const text = storage.getItem(PROJECT_KEY)
  return text === null ? null : parseProject(text)
}
