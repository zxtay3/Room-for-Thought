import { roomName } from './roomNames'
import type { Project } from './projectStorage'
import { selectedRoomProject, updateRoomProject } from './adjacentRooms'
import { findDuplicatePosition } from './collision'

export function transferFurniture(project:Project,sourceIndex:number,id:string):Project|string {
  if(!project.adjacent)return 'Add a second room before moving furniture between rooms.'
  if(sourceIndex!==0 && sourceIndex!==1)return 'Source room not found.'
  const targetIndex=1-sourceIndex
  const source=selectedRoomProject(project,sourceIndex),target=selectedRoomProject(project,targetIndex)
  const item=source.furniture.find(entry=>entry.id===id)
  if(!item)return 'Select furniture to move.'
  if(target.furniture.some(entry=>entry.id===id))return 'The destination already contains an item with this ID. No furniture was moved.'
  // Reuse the fixed-orientation placement search; preserve the original ID and dimensions.
  const placed=findDuplicatePosition(target.room.width,target.room.length,target.furniture,item,item.id,target.openings)
  if(!placed)return `No free position found in ${roomName(project,targetIndex)}. Move furniture, enlarge that room, or resize the item first.`
  const removed=updateRoomProject(project,sourceIndex,room=>({...room,furniture:room.furniture.filter(entry=>entry.id!==id)}))
  return updateRoomProject(removed,targetIndex,room=>({...room,furniture:[...room.furniture,placed]}))
}
