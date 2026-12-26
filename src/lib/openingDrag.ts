import { isConnection, editConnection, layoutError } from './multiRooms'
import type { Project } from './projectStorage'
import { selectedRoomProject, updateRoomProject, moveConnectingDoor, CONNECTION_ID } from './adjacentRooms'
import { openingError } from './openings'
import { hasBlockedDoor } from './doorClearance'
import { wallTransform } from './walls'
import type { Wall } from './walls'

export function wallOffsetAt(wall:Wall,width:number,length:number,roomX:number,x:number,z:number,roomZ=0) {
  const t=wallTransform(wall,width,length)
  return (x-roomX-t.x)*Math.cos(t.rotation)-(z-roomZ-t.z)*Math.sin(t.rotation)
}
export function moveOpening(project:Project,roomIndex:number,id:string,offset:number):Project|string {
  if(!Number.isFinite(offset))return 'Invalid opening position.'
  if(project.layout&&!project.layout.rooms[roomIndex])return 'Room not found.'
  if(project.layout&&isConnection(project,id))return editConnection(project,roomIndex,id,{offset})
  if(!project.layout && roomIndex!==0 && (roomIndex!==1 || !project.adjacent))return 'Room not found.'
  if(id===CONNECTION_ID)return roomIndex===1 ? moveConnectingDoor(project,offset) : 'Door not found.'
  const room=selectedRoomProject(project,roomIndex)
  if(!room.openings.some(o=>o.id===id))return 'Opening not found.'
  const openings=room.openings.map(o=>o.id===id ? {...o,offset} : o)
  const error=openingError(openings,room.room.width,room.room.height,room.room.length)
  if(error)return error
  if(hasBlockedDoor(room.furniture,openings,room.room.length,room.room.width))return 'This position would block a door with furniture.'
  const next=updateRoomProject(project,roomIndex,p=>({...p,openings}))
  return layoutError(next)??next
}
