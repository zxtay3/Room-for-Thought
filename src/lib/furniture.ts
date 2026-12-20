export const furnitureCatalogue = {
  table: { label: 'Table', width: 1.2, depth: 0.8, height: 0.75 },
  chair: { label: 'Chair', width: 0.5, depth: 0.5, height: 0.9 },
  diningChair: { label: 'Leather dining chair', width: 0.4335707724094391, depth: 0.5764201134443283, height: 0.9733776897192001 },
}

export type FurnitureKind = keyof typeof furnitureCatalogue
export type FurnitureDimensions = { width: number; depth: number; height: number }
export type FurnitureItem = {
  dimensions?: FurnitureDimensions
  id: string
  kind: FurnitureKind
  x: number
  z: number
  rotation: number
}

export const dimensionLimits = {
  table: { width:[0.3,3], depth:[0.3,2], height:[0.3,1.5] },
  chair: { width:[0.3,1.5], depth:[0.3,1.5], height:[0.6,1.8] },
} as const

export function furnitureDimensions(item: Pick<FurnitureItem,'kind'|'dimensions'>): FurnitureDimensions {
  return item.kind === 'diningChair' ? furnitureCatalogue.diningChair : item.dimensions ?? furnitureCatalogue[item.kind]
}

export function validDimensions(kind: FurnitureKind, dimensions: FurnitureDimensions) {
  if (kind === 'diningChair') return false
  return (['width','depth','height'] as const).every(axis => {
    const [min,max] = dimensionLimits[kind][axis]
    return Number.isFinite(dimensions[axis]) && dimensions[axis] >= min && dimensions[axis] <= max
  })
}
