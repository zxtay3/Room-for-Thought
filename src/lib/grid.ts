// Coordinates and spacing are in metres, relative to the room centre.
export function snapToGrid(value: number, gridSize: number) {
  return Number((Math.round(value / gridSize) * gridSize).toFixed(6))
}

export function floorGridPositions(width: number, length: number, spacing: number) {
  const points: number[] = []
  for (let i = Math.ceil(-width / 2 / spacing); i <= Math.floor(width / 2 / spacing); i++) {
    const x = i * spacing
    points.push(x, 0.006, -length / 2, x, 0.006, length / 2)
  }
  for (let i = Math.ceil(-length / 2 / spacing); i <= Math.floor(length / 2 / spacing); i++) {
    const z = i * spacing
    points.push(-width / 2, 0.006, z, width / 2, 0.006, z)
  }
  return new Float32Array(points)
}
