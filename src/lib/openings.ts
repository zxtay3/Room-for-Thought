import { WALLS, wallSpan } from './walls'
import type { Wall } from './walls'
export type Opening = {
  passage?: boolean
  id: string
  kind: 'door' | 'window'
  hingeSide?: 'left' | 'right'
  wall: Wall
  offset: number
  width: number
  height: number
  sillHeight: number
}

export function openingError(openings: Opening[], wallWidth: number, wallHeight: number, roomLength: number = wallWidth): string | null {
  const ids = new Set<string>()
  for (const o of openings) {
    if (!o || typeof o.id !== 'string' || !o.id.trim() || ids.has(o.id)
      || (o.kind !== 'door' && o.kind !== 'window') || !WALLS.includes(o.wall)
      || ![o.offset, o.width, o.height, o.sillHeight].every(Number.isFinite)) return 'Invalid opening data.'
    if (o.hingeSide !== undefined && (o.kind !== 'door' || (o.hingeSide !== 'left' && o.hingeSide !== 'right'))) return 'Invalid door hinge side.'
    ids.add(o.id)
    if (o.width < 0.4 || o.height < 0.4 || o.sillHeight < 0
      || (o.kind === 'door' && o.sillHeight !== 0)) return 'Opening dimensions are invalid.'
    if (Math.abs(o.offset) + o.width / 2 > wallSpan(o.wall,wallWidth,roomLength) / 2 - 0.1 + 1e-9
      || o.sillHeight + o.height > wallHeight - 0.1 + 1e-9) return 'Keep openings inside the wall with 10 cm at the sides and ceiling.'
  }
  for (let i = 0; i < openings.length; i++) for (let j = i + 1; j < openings.length; j++) {
    const a = openings[i], b = openings[j]
    if (a.wall === b.wall && Math.abs(a.offset - b.offset) < (a.width + b.width) / 2 + 0.1 - 1e-9
      && a.sillHeight < b.sillHeight + b.height + 0.1 - 1e-9
      && b.sillHeight < a.sillHeight + a.height + 0.1 - 1e-9) return 'Keep at least 10 cm of wall between openings.'
  }
  return null
}

// Split at every opening edge; omit cells whose centres lie inside an opening.
export function wallPieces(width: number, height: number, openings: Opening[]) {
  const xs = [...new Set([-width / 2, width / 2, ...openings.flatMap(o => [o.offset - o.width / 2, o.offset + o.width / 2])])].sort((a,b) => a-b)
  const ys = [...new Set([0, height, ...openings.flatMap(o => [o.sillHeight, o.sillHeight + o.height])])].sort((a,b) => a-b)
  const pieces: {x: number; y: number; width: number; height: number}[] = []
  for (let i=0; i<xs.length-1; i++) for (let j=0; j<ys.length-1; j++) {
    const x=(xs[i]+xs[i+1])/2, y=(ys[j]+ys[j+1])/2
    if (!openings.some(o => Math.abs(x-o.offset)<o.width/2 && y>o.sillHeight && y<o.sillHeight+o.height)) {
      pieces.push({x,y,width:xs[i+1]-xs[i],height:ys[j+1]-ys[j]})
    }
  }
  return pieces
}
