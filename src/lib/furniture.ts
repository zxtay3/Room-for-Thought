export const furnitureCatalogue = {
  table: { label: 'Table', width: 1.2, depth: 0.8, height: 0.75 },
  chair: { label: 'Chair', width: 0.5, depth: 0.5, height: 0.9 },
  diningChair: { label: 'Leather dining chair', width: 0.4335707724094391, depth: 0.5764201134443283, height: 0.9733776897192001 },
}

export type FurnitureKind = keyof typeof furnitureCatalogue
export type FurnitureItem = {
  id: string
  kind: FurnitureKind
  x: number
  z: number
  rotation: number
}
