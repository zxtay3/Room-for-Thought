export type Lighting = { shadows: boolean; intensity: number; direction: number }
export const defaultLighting: Lighting = {shadows:true,intensity:2,direction:45}
export function parseLighting(value: unknown): Lighting {
  if (!value || typeof value !== 'object') throw new Error('Invalid lighting settings.')
  const {shadows,intensity,direction} = value as Record<string,unknown>
  if (typeof shadows !== 'boolean' || typeof intensity !== 'number' || !Number.isFinite(intensity)
    || intensity < 0 || intensity > 4 || typeof direction !== 'number' || !Number.isFinite(direction)
    || direction < 0 || direction > 360) throw new Error('Invalid lighting settings.')
  return {shadows,intensity,direction}
}
export function lightRig(width: number,length: number,height: number,direction: number) {
  // A bounding sphere covers the room regardless of the light's azimuth.
  const radius = Math.hypot(width/2+0.2,length/2+0.2,height/2+0.2)
  const distance = radius*2+1
  const angle = direction*Math.PI/180
  const elevation = Math.PI/3
  return {radius,distance,position:[
    Math.sin(angle)*Math.cos(elevation)*distance,
    height/2+Math.sin(elevation)*distance,
    Math.cos(angle)*Math.cos(elevation)*distance,
  ] as [number,number,number]}
}
