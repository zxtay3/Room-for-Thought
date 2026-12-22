export const furnitureCatalogue = {
  table: { label: 'Table', width: 1.2, depth: 0.8, height: 0.75 },
  sofa: { label: 'Sofa', width: 2, depth: 0.9, height: 0.85 },
  bed: { label: 'Bed', width: 1.5, depth: 2.1, height: 1 },
  wardrobe: { label: 'Wardrobe', width: 1.2, depth: 0.6, height: 2 },
  chair: { label: 'Chair', width: 0.5, depth: 0.5, height: 0.9 },
  diningChair: { label: 'Leather dining chair', width: 0.4335707724094391, depth: 0.5764201134443283, height: 0.9733776897192001 },
}

export type FurnitureKind = keyof typeof furnitureCatalogue
export function isFurnitureKind(value: unknown): value is FurnitureKind {
  return typeof value === 'string' && Object.hasOwn(furnitureCatalogue, value)
}

export type FurnitureDimensions = { width: number; depth: number; height: number }
export type FurnitureItem = {
  colour?: string
  dimensions?: FurnitureDimensions
  id: string
  kind: FurnitureKind
  x: number
  z: number
  rotation: number
}

export const dimensionLimits = {
  sofa: { width:[1,3.5], depth:[0.6,1.5], height:[0.5,1.3] },
  bed: { width:[0.8,2.2], depth:[1.6,2.4], height:[0.5,1.5] },
  wardrobe: { width:[0.5,3], depth:[0.3,1], height:[1,2.4] },
  table: { width:[0.3,3], depth:[0.3,2], height:[0.3,1.5] },
  chair: { width:[0.3,1.5], depth:[0.3,1.5], height:[0.6,1.8] },
} as const

export function furnitureDimensions(item: Pick<FurnitureItem,'kind'|'dimensions'>): FurnitureDimensions {
  const {width,depth,height} = item.kind === 'diningChair' ? furnitureCatalogue.diningChair : item.dimensions ?? furnitureCatalogue[item.kind]
  return {width,depth,height}
}

export function validDimensions(kind: FurnitureKind, dimensions: FurnitureDimensions) {
  if (kind === 'diningChair') return false
  return (['width','depth','height'] as const).every(axis => {
    const [min,max] = dimensionLimits[kind][axis]
    return Number.isFinite(dimensions[axis]) && dimensions[axis] >= min && dimensions[axis] <= max
  })
}

export const furnitureColours = {
  table: '#9b6b43', chair: '#56806c', sofa: '#657e89', bed: '#829d98', wardrobe: '#b48b62',
} as const

export function validFurnitureColour(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value)
}

export function recolourFurniture(item: FurnitureItem, colour: string | undefined): FurnitureItem {
  if (item.kind === 'diningChair' || (colour !== undefined && !validFurnitureColour(colour))) return item
  const next = {...item}
  if (colour === undefined) delete next.colour
  else next.colour = colour.toLowerCase()
  return next
}
