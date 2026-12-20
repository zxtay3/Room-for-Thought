import { furnitureCatalogue } from './furniture'
import type { FurnitureKind, FurnitureDimensions } from './furniture'

export function furnitureBounds(roomWidth: number, roomLength: number, degrees: number, kind: FurnitureKind, dimensions: FurnitureDimensions = furnitureCatalogue[kind]) {
  const angle = degrees * Math.PI / 180
  const cos = Math.abs(Math.cos(angle))
  const sin = Math.abs(Math.sin(angle))
  const spanX = dimensions.width * cos + dimensions.depth * sin
  const spanZ = dimensions.width * sin + dimensions.depth * cos

  return {
    spanX,
    spanZ,
    fits: spanX <= roomWidth + 1e-9 && spanZ <= roomLength + 1e-9,
    maxX: Math.max(0, (roomWidth - spanX) / 2),
    maxZ: Math.max(0, (roomLength - spanZ) / 2),
  }
}

export function clampPosition(value: number, limit: number) {
  return Math.max(-limit, Math.min(limit, value))
}
