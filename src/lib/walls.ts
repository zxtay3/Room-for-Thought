export const WALL_THICKNESS = 0.15
export const WALLS = ['back','front','left','right'] as const
export type Wall = typeof WALLS[number]
export function wallSpan(wall:Wall,width:number,length:number) {
  return wall==='left'||wall==='right' ? length : width
}
// Local +Z always faces into the room; local +X runs right when facing the wall.
export function wallTransform(wall:Wall,width:number,length:number) {
  const t=WALL_THICKNESS
  switch(wall) {
    case 'back': return {x:0,z:-(length+t)/2,rotation:0}
    case 'front': return {x:0,z:(length+t)/2,rotation:Math.PI}
    case 'left': return {x:-(width+t)/2,z:0,rotation:Math.PI/2}
    case 'right': return {x:(width+t)/2,z:0,rotation:-Math.PI/2}
  }
}
export function wallPoint(wall:Wall,width:number,length:number,x:number,z:number): [number,number] {
  const t=wallTransform(wall,width,length),c=Math.cos(t.rotation),s=Math.sin(t.rotation)
  return [t.x+x*c+z*s,t.z-x*s+z*c]
}
