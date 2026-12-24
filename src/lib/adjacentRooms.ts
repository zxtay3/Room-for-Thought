import { openingError } from './openings'
import { hasBlockedDoor } from './doorClearance'
import type { Project } from './projectStorage'
import type { Opening } from './openings'
import { WALL_THICKNESS } from './walls'
import { canStand, VIEWER_RADIUS } from './walkthrough'
import { doorHinge, DOOR_FRAME, DOOR_THICKNESS } from './doorClearance'
export const CONNECTION_ID = 'shared-connecting-door'
export function roomViews(project: Project) {
  const a=project.adjacent
  const totalWidth=project.room.width+(a ? WALL_THICKNESS+a.width : 0)
  const firstX=a ? -totalWidth/2+project.room.width/2 : 0
  const rooms=[{...project,adjacent:undefined,x:firstX,index:0}]
  if(a) rooms.push({...project,adjacent:undefined,room:{...project.room,name:a.name,width:a.width},finishes:a.finishes,
    furniture:a.furniture,openings:[...a.openings,a.connection],x:totalWidth/2-a.width/2,index:1})
  return {rooms,totalWidth}
}
export function selectedRoomProject(project:Project,index:number):Project {
  const a=project.adjacent
  return index===1&&a ? {...project,room:{...project.room,name:a.name,width:a.width},finishes:a.finishes,furniture:a.furniture,openings:[...a.openings,a.connection]} : project
}
export function updateRoomProject(project:Project,index:number,update:(room:Project)=>Project):Project {
  if(index!==1||!project.adjacent)return update(project)
  const next=update(selectedRoomProject(project,1)),a=project.adjacent
  return {...project,lighting:next.lighting,adjacent:{...a,...(next.room.name!==undefined ? {name:next.room.name} : {}),width:next.room.width,finishes:next.finishes,furniture:next.furniture,
    openings:next.openings.filter(o=>o.id!==CONNECTION_ID)}}
}
export function connectingDoor():Opening {
  return {id:CONNECTION_ID,kind:'door',wall:'left',offset:0,width:1,height:2.1,sillHeight:0,hingeSide:'left'}
}
// The outer boundary remains solid. Only the shared doorway is traversable.
export function canStandInLayout(x:number,z:number,project:Project) {
  const {rooms,totalWidth}=roomViews(project),length=project.room.length
  if(!Number.isFinite(x)||!Number.isFinite(z)||Math.abs(x)>totalWidth/2-VIEWER_RADIUS||Math.abs(z)>length/2-VIEWER_RADIUS)return false
  const furniture=rooms.flatMap(room=>room.furniture.map(item=>({...item,x:item.x+room.x})))
  if(!canStand(x,z,totalWidth,length,furniture))return false
  const a=project.adjacent
  if(!a)return true
  const right=rooms[1],wallX=right.x-a.width/2-WALL_THICKNESS/2,door=a.connection
  const centreZ=-door.offset,half=door.width/2-DOOR_FRAME
  const circleHitsBox=(cx:number,cz:number,hx:number,hz:number)=>{
    const dx=Math.max(Math.abs(x-cx)-hx,0),dz=Math.max(Math.abs(z-cz)-hz,0)
    return dx*dx+dz*dz<VIEWER_RADIUS**2-1e-9
  }
  const low=centreZ-half,high=centreZ+half
  if(circleHitsBox(wallX,(-length/2+low)/2,WALL_THICKNESS/2,(low+length/2)/2))return false
  if(circleHitsBox(wallX,(high+length/2)/2,WALL_THICKNESS/2,(length/2-high)/2))return false
  // At 90° the connecting panel lies along world X, into room 2.
  const hinge=doorHinge(door),panelLength=door.width-2*DOOR_FRAME
  if(circleHitsBox(wallX+panelLength/2,-door.offset-hinge.pivotX,panelLength/2,DOOR_THICKNESS/2))return false
  return true
}
export function layoutWalkStep(x:number,z:number,dx:number,dz:number,project:Project) {
  const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.05))
  for(let i=0;i<steps;i++){
    if(canStandInLayout(x+dx/steps,z,project))x+=dx/steps
    if(canStandInLayout(x,z+dz/steps,project))z+=dz/steps
  }
  return {x,z}
}

export function moveConnectingDoor(project:Project,offset:number):Project|string {
  const a=project.adjacent
  if(!a)return 'Add an adjacent room first.'
  if(!Number.isFinite(offset))return 'Enter a valid door position.'
  const connection={...a.connection,offset}
  const openings=[...a.openings,connection]
  const error=openingError(openings,a.width,project.room.height,project.room.length)
  if(error)return error
  if(hasBlockedDoor(a.furniture,openings,project.room.length,a.width))return 'This door position would overlap furniture in Room 2.'
  return {...project,adjacent:{...a,connection}}
}
