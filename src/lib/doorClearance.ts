import { wallPoint } from './walls'
export { WALL_THICKNESS } from './walls'
import { furnitureDimensions } from './furniture'
import type { FurnitureItem } from './furniture'
import type { Opening } from './openings'
export const DOOR_FRAME = 0.05
export const DOOR_THICKNESS = 0.04
export const DOOR_ANGLE = Math.PI / 2
export type FloorPoint = [number,number]
const cross = (a:FloorPoint,b:FloorPoint,c:FloorPoint) => (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])

export function doorHinge(door:Opening) {
  const direction=door.hingeSide==='right' ? -1 : 1
  return {pivotX:direction*(-door.width/2+DOOR_FRAME),panelX:direction*(door.width-2*DOOR_FRAME)/2,rotation:-direction*DOOR_ANGLE}
}

// Convex envelope of the actual panel swept from closed to its displayed 90° angle.
// Samples every 3°; the same polygon is used for drawing and collision checks.
export function doorSwingPolygon(door:Opening,length:number,width:number=length): FloorPoint[] {
  if(door.passage)return [[door.offset-door.width/2,0],[door.offset+door.width/2,0],[door.offset+door.width/2,.3],[door.offset-door.width/2,.3]].map(p=>wallPoint(door.wall,width,length,p[0],p[1]))
  const hingeX=door.offset-door.width/2+DOOR_FRAME, hingeZ=0
  const points:FloorPoint[]=[]
  for(let i=0;i<=30;i++) {
    const angle=DOOR_ANGLE*i/30, c=Math.cos(angle),s=Math.sin(angle)
    for(const x of [0,door.width-2*DOOR_FRAME]) for(const z of [-DOOR_THICKNESS/2,DOOR_THICKNESS/2])
      points.push([door.hingeSide==='right' ? 2*door.offset-(hingeX+x*c-z*s) : hingeX+x*c-z*s,hingeZ+x*s+z*c])
  }
  points.sort((a,b)=>a[0]-b[0]||a[1]-b[1])
  const half=(values:FloorPoint[])=>{
    const result:FloorPoint[]=[]
    for(const p of values){while(result.length>=2&&cross(result.at(-2)!,result.at(-1)!,p)<=0)result.pop();result.push(p)}
    return result
  }
  return [...half(points).slice(0,-1),...half([...points].reverse()).slice(0,-1)].map(p=>wallPoint(door.wall,width,length,p[0],p[1]))
}
export function doorBlocksFurniture(item:FurnitureItem,door:Opening,length:number,width:number=length) {
  if(door.kind!=='door')return false
  const size=furnitureDimensions(item),angle=item.rotation*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle)
  const rectangle:FloorPoint[]=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,z])=>{
    const dx=x*size.width/2,dz=z*size.depth/2
    return [item.x+dx*c+dz*s,item.z-dx*s+dz*c]
  })
  const polygon=doorSwingPolygon(door,length,width)
  return [polygon,rectangle].every(points=>points.every((p,i)=>{
    const next=points[(i+1)%points.length],axis=[-(next[1]-p[1]),next[0]-p[0]]
    const project=(shape:FloorPoint[])=>shape.map(v=>v[0]*axis[0]+v[1]*axis[1])
    const a=project(polygon),b=project(rectangle)
    return Math.max(...a)>Math.min(...b)+1e-9 && Math.max(...b)>Math.min(...a)+1e-9
  }))
}
export const blocksDoor = (item:FurnitureItem,openings:Opening[],length:number,width:number=length) => openings.some(door=>doorBlocksFurniture(item,door,length,width))
export const hasBlockedDoor = (items:FurnitureItem[],openings:Opening[],length:number,width:number=length) => items.some(item=>blocksDoor(item,openings,length,width))
