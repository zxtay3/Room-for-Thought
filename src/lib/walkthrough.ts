import { furnitureCatalogue } from './furniture'
import type { FurnitureItem } from './furniture'
export const VIEWER_RADIUS = 0.25
export function canStand(x: number,z: number,width: number,length: number,items: FurnitureItem[]) {
  if (!Number.isFinite(x) || !Number.isFinite(z) || Math.abs(x)>width/2-VIEWER_RADIUS || Math.abs(z)>length/2-VIEWER_RADIUS) return false
  return items.every(item => {
    const angle=item.rotation*Math.PI/180, dx=x-item.x, dz=z-item.z
    const localX=dx*Math.cos(angle)-dz*Math.sin(angle)
    const localZ=dx*Math.sin(angle)+dz*Math.cos(angle)
    const dimensions=furnitureCatalogue[item.kind]
    const distanceX=Math.max(Math.abs(localX)-dimensions.width/2,0)
    const distanceZ=Math.max(Math.abs(localZ)-dimensions.depth/2,0)
    return distanceX*distanceX+distanceZ*distanceZ >= VIEWER_RADIUS*VIEWER_RADIUS-1e-9
  })
}
export function findWalkStart(width: number,length: number,items: FurnitureItem[]) {
  if (canStand(0,0,width,length,items)) return {x:0,z:0}
  const candidates=[]
  for(let x=-width/2+VIEWER_RADIUS;x<=width/2-VIEWER_RADIUS+1e-9;x+=0.2)
    for(let z=-length/2+VIEWER_RADIUS;z<=length/2-VIEWER_RADIUS+1e-9;z+=0.2)
      if(canStand(x,z,width,length,items)) candidates.push({x,z})
  candidates.sort((a,b)=>a.x*a.x+a.z*a.z-b.x*b.x-b.z*b.z)
  return candidates[0] ?? null
}
export function walkStep(x:number,z:number,dx:number,dz:number,width:number,length:number,items:FurnitureItem[]) {
  const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/0.05))
  for(let i=0;i<steps;i++) {
    // Resolve each axis separately to slide along obstacles.
    if(canStand(x+dx/steps,z,width,length,items)) x+=dx/steps
    if(canStand(x,z+dz/steps,width,length,items)) z+=dz/steps
  }
  return {x,z}
}
