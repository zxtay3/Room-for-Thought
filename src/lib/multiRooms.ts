import type { Project } from './projectStorage'
import type { Opening } from './openings'
import { openingError } from './openings'
import type { Wall } from './walls'
import { WALLS, WALL_THICKNESS, wallSpan, wallTransform } from './walls'
import { hasBlockedDoor, DOOR_FRAME, DOOR_THICKNESS, doorHinge } from './doorClearance'
import { canStand, VIEWER_RADIUS } from './walkthrough'

export type LayoutRoom = Pick<Project,'finishes'|'furniture'|'openings'> & {id:string; name?:string; width:number; length:number}
export type Connection = {id:string;parent:string;child:string;wall:Wall;shift:number;offset:number;width:number;height:number;hingeSide:'left'|'right'}
export type Layout = {rooms:LayoutRoom[];connections:Connection[]}
export const oppositeWall:Record<Wall,Wall>={left:'right',right:'left',front:'back',back:'front'}
export const isConnection=(project:Project,id:string)=>id==='shared-connecting-door'||!!project.layout?.connections.some(c=>c.id===id)
export function asLayout(project:Project):Layout {
  if(project.layout)return project.layout
  const rooms:LayoutRoom[]=[{id:'room-1',name:project.room.name,width:project.room.width,length:project.room.length,finishes:project.finishes,furniture:project.furniture,openings:project.openings}]
  const connections:Connection[]=[]
  if(project.adjacent){const a=project.adjacent
    rooms.push({id:'room-2',name:a.name,width:a.width,length:project.room.length,finishes:a.finishes,furniture:a.furniture,openings:a.openings})
    connections.push({id:a.connection.id,parent:'room-1',child:'room-2',wall:'right',shift:0,offset:-a.connection.offset,width:a.connection.width,height:a.connection.height,hingeSide:a.connection.hingeSide??'left'})
  }
  return {rooms,connections}
}
export function withLayout(project:Project,layout:Layout):Project {
  const first=layout.rooms[0]
  const {adjacent: _adjacent,...base}=project
  void _adjacent
  return {...base,version:11,layout,room:{name:first.name,width:first.width,length:first.length,height:project.room.height},furniture:first.furniture,openings:first.openings,finishes:first.finishes}
}
export function layoutPositions(layout:Layout) {
  const placed=new Map<string,{x:number;z:number}>()
  if(layout.rooms[0])placed.set(layout.rooms[0].id,{x:0,z:0})
  for(let pass=0;pass<layout.rooms.length;pass++)for(const c of layout.connections){
    const p=layout.rooms.find(r=>r.id===c.parent),r=layout.rooms.find(r=>r.id===c.child),pos=placed.get(c.parent)
    if(!p||!r||!pos||placed.has(c.child))continue
    const t=wallTransform(c.wall,p.width,p.length),co=Math.cos(t.rotation),si=Math.sin(t.rotation)
    const distance=(c.wall==='left'||c.wall==='right' ? p.width+r.width : p.length+r.length)/2+WALL_THICKNESS
    placed.set(r.id,{x:pos.x+c.shift*co-distance*si,z:pos.z-c.shift*si-distance*co})
  }
  const rooms=layout.rooms.map(r=>({...r,...(placed.get(r.id)??{x:NaN,z:NaN})}))
  const minX=Math.min(...rooms.map(r=>r.x-r.width/2)),maxX=Math.max(...rooms.map(r=>r.x+r.width/2))
  const minZ=Math.min(...rooms.map(r=>r.z-r.length/2)),maxZ=Math.max(...rooms.map(r=>r.z+r.length/2))
  return {rooms:rooms.map(r=>({...r,x:r.x-(minX+maxX)/2,z:r.z-(minZ+maxZ)/2})),totalWidth:maxX-minX,totalLength:maxZ-minZ}
}
export function sharedInterval(layout:Layout,c:Connection) {
  const p=layout.rooms.find(r=>r.id===c.parent)!,r=layout.rooms.find(r=>r.id===c.child)!
  const a=wallSpan(c.wall,p.width,p.length)/2,b=wallSpan(c.wall,r.width,r.length)/2
  return {low:Math.max(-a,c.shift-b),high:Math.min(a,c.shift+b)}
}
export function connectionOpening(c:Connection,child:boolean):Opening {
  return {id:c.id,kind:'door',wall:child?oppositeWall[c.wall]:c.wall,offset:child?c.shift-c.offset:c.offset,width:c.width,height:c.height,sillHeight:0,hingeSide:c.hingeSide,...(!child?{passage:true}:{})}
}
export function roomOpenings(layout:Layout,id:string) {
  return [...layout.rooms.find(r=>r.id===id)!.openings,...layout.connections.filter(c=>c.parent===id||c.child===id).map(c=>connectionOpening(c,c.child===id))]
}
export function layoutError(project:Project):string|null {
  if(!project.layout)return null
  const l=project.layout
  if(!l.rooms.length||l.rooms.length>30)return 'Use between 1 and 30 rooms.'
  const ids=new Set(l.rooms.map(r=>r.id))
  if(ids.size!==l.rooms.length||l.rooms.some(r=>typeof r.id!=='string'||!r.id.trim()))return 'Invalid room identities.'
  if(l.connections.length!==l.rooms.length-1)return 'Every added room must attach to one existing room.'
  const children=new Set<string>(),doors=new Set<string>()
  for(const c of l.connections){
    if(!c||typeof c.id!=='string'||!c.id.trim()||doors.has(c.id)||!ids.has(c.parent)||!ids.has(c.child)||c.parent===c.child||c.child===l.rooms[0].id||children.has(c.child)||!WALLS.includes(c.wall)
      ||![c.shift,c.offset,c.width,c.height].every(Number.isFinite)||c.width<.9||c.height<2||!['left','right'].includes(c.hingeSide))return 'Invalid room connection.'
    children.add(c.child);doors.add(c.id)
  }
  const positioned=layoutPositions(l).rooms
  if(positioned.some(r=>!Number.isFinite(r.x)||!Number.isFinite(r.z)))return 'Room connections must form one connected layout without cycles.'
  for(const r of l.rooms){
    if(!Number.isFinite(r.width)||!Number.isFinite(r.length)||r.width<1||r.width>10||r.length<1||r.length>20)return 'Room sizes must be 1–10 m wide and 1–20 m deep.'
    if(r.openings.some(o=>doors.has(o.id)||o.passage))return 'Connecting doors must be stored with their room connection.'
    const openings=roomOpenings(l,r.id),error=openingError(openings,r.width,project.room.height,r.length)
    if(error)return error
    if(hasBlockedDoor(r.furniture,openings.filter(o=>doors.has(o.id)),r.length,r.width))return 'Move furniture away from the connecting doorway and door swing.'
  }
  for(const c of l.connections){
    const {low,high}=sharedInterval(l,c)
    if(c.offset-c.width/2<low+.1-1e-9||c.offset+c.width/2>high-.1+1e-9)return 'The connecting door must fit inside the shared wall with 10 cm at each side.'
    for(const id of [c.parent,c.child]){
      const child=id===c.child,r=l.rooms.find(r=>r.id===id)!,wall=child?oppositeWall[c.wall]:c.wall
      const lo=child?c.shift-high:low,hi=child?c.shift-low:high
      if(r.openings.some(o=>o.wall===wall&&o.offset+o.width/2>lo-.1&&o.offset-o.width/2<hi+.1))return 'Move or remove existing openings from the section of wall being joined.'
    }
  }
  for(let i=0;i<positioned.length;i++)for(let j=i+1;j<positioned.length;j++){
    const a=positioned[i],b=positioned[j]
    const dx=Math.abs(a.x-b.x)-(a.width+b.width)/2,dz=Math.abs(a.z-b.z)-(a.length+b.length)/2
    if(dx<WALL_THICKNESS-1e-8&&dz<WALL_THICKNESS-1e-8)return 'Rooms or their walls would overlap. Choose another wall, alignment, or size.'
    const linked=l.connections.some(c=>(c.parent===a.id&&c.child===b.id)||(c.parent===b.id&&c.child===a.id))
    if(!linked&&((dx<2*WALL_THICKNESS-1e-8&&dz<-1e-8)||(dz<2*WALL_THICKNESS-1e-8&&dx<-1e-8)))return 'Leave space between rooms that are not joined by a connection.'
  }
  return null
}
export function attachRoom(project:Project,index:number,wall:Wall,width:number,length:number,shift:number,id:string):Project|string {
  const old=asLayout(project),parent=old.rooms[index]
  if(!parent)return 'Select an existing room.'
  const room:LayoutRoom={id,width,length,furniture:[],openings:[],finishes:{...parent.finishes}}
  const connection:Connection={id:`connection-${id}`,parent:parent.id,child:id,wall,shift,offset:0,width:1,height:2.1,hingeSide:'left'}
  const layout={rooms:[...old.rooms,room],connections:[...old.connections,connection]}
  const interval=sharedInterval(layout,connection)
  connection.offset=(interval.low+interval.high)/2
  const next=withLayout(project,layout),error=layoutError(next)
  return error??next
}
export function removeLayoutRoom(project:Project,index:number):Project|string {
  const layout=asLayout(project),room=layout.rooms[index]
  if(!room||index===0)return 'The first room anchors the layout and cannot be removed.'
  if(layout.connections.some(c=>c.parent===room.id))return 'Remove this room’s attached rooms first.'
  return withLayout(project,{rooms:layout.rooms.filter(r=>r.id!==room.id),connections:layout.connections.filter(c=>c.child!==room.id)})
}
export function editConnection(project:Project,index:number,id:string,changes:{offset?:number;hingeSide?:'left'|'right'}):Project|string {
  const layout=asLayout(project),room=layout.rooms[index],c=layout.connections.find(c=>c.id===id)
  if(!c||!room||(c.parent!==room.id&&c.child!==room.id))return 'Connecting door not found.'
  const nextConnection={...c,...changes,...(changes.offset!==undefined?{offset:c.child===room.id?c.shift-changes.offset:changes.offset}:{})}
  const next=withLayout(project,{...layout,connections:layout.connections.map(entry=>entry.id===id?nextConnection:entry)})
  return layoutError(next)??next
}

// Test the viewer against every solid wall segment, the open panels, and furniture.
export function canStandMulti(x:number,z:number,project:Project) {
  const layout=project.layout!,{rooms,totalWidth,totalLength}=layoutPositions(layout)
  if(!Number.isFinite(x)||!Number.isFinite(z))return false
  const circleBox=(px:number,pz:number,hx:number,hz:number)=>Math.max(Math.abs(px)-hx,0)**2+Math.max(Math.abs(pz)-hz,0)**2<VIEWER_RADIUS**2-1e-9
  let onFloor=rooms.some(r=>Math.abs(x-r.x)<=r.width/2&&Math.abs(z-r.z)<=r.length/2)
  for(const r of rooms)for(const wall of WALLS){
    const t=wallTransform(wall,r.width,r.length),co=Math.cos(t.rotation),si=Math.sin(t.rotation)
    const dx=x-r.x-t.x,dz=z-r.z-t.z,u=dx*co-dz*si,v=dx*si+dz*co,span=wallSpan(wall,r.width,r.length)
    const doors=layout.connections.filter(c=>(c.parent===r.id&&c.wall===wall)||(c.child===r.id&&oppositeWall[c.wall]===wall)).map(c=>connectionOpening(c,c.child===r.id)).sort((a,b)=>a.offset-b.offset)
    let from=-span/2-WALL_THICKNESS
    for(const d of doors){
      const low=d.offset-d.width/2+DOOR_FRAME,high=d.offset+d.width/2-DOOR_FRAME
      if(circleBox(u-(from+low)/2,v,(low-from)/2,WALL_THICKNESS/2))return false
      if(Math.abs(v)<=WALL_THICKNESS/2&&u>=low&&u<=high)onFloor=true
      if(!d.passage){const panel=d.width-2*DOOR_FRAME
        if(circleBox(u-d.offset-doorHinge(d).pivotX,v-panel/2,DOOR_THICKNESS/2,panel/2))return false
      }
      from=high
    }
    if(circleBox(u-(from+span/2+WALL_THICKNESS)/2,v,(span/2+WALL_THICKNESS-from)/2,WALL_THICKNESS/2))return false
  }
  const furniture=rooms.flatMap(r=>r.furniture.map(f=>({...f,x:f.x+r.x,z:f.z+r.z})))
  return onFloor&&canStand(x,z,totalWidth+2,totalLength+2,furniture)
}
