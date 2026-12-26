import type { Project } from './projectStorage'
export const MAX_ROOM_NAME = 40
export function roomName(project: Project, index: number): string {
  return (project.layout ? project.layout.rooms[index]?.name : index===1 ? project.adjacent?.name : project.room.name)?.trim() || `Room ${index+1}`
}
export function normaliseRoomName(value: string, index: number): string {
  return value.trim().slice(0,MAX_ROOM_NAME) || `Room ${index+1}`
}
export function parseRoomName(value: unknown): string | undefined {
  if(value===undefined)return undefined
  if(typeof value!=='string' || value.length>MAX_ROOM_NAME)throw new Error('Invalid room name.')
  return value.trim() || undefined
}
export function roomAreaLabel(width:number,length:number):string {
  return `${(width*length).toFixed(1)} m²`
}
