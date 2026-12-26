import { useEffect, useLayoutEffect, useRef } from 'react'
import { useThree } from '@react-three/fiber'
import { Plane, Raycaster, Vector2, Vector3 } from 'three'
import type { Object3D } from 'three'
import type { Project } from '../lib/projectStorage'
import { roomViews } from '../lib/adjacentRooms'
import { wallTransform } from '../lib/walls'
import { moveOpening, wallOffsetAt } from '../lib/openingDrag'
import { snapToGrid } from '../lib/grid'

type Props={project:Project;floorPlan:boolean;enabled:boolean;snapEnabled:boolean;gridSize:number;
  onSelect:(room:number,id:string)=>void;onMove:(room:number,id:string,offset:number)=>void;
  onPreview:(project:Project|null)=>void;onFeedback:(message:string)=>void}
export default function DraggableOpenings(props:Props) {
  const {camera,gl,scene,controls}=useThree()
  const handlers=useRef(props)
  useLayoutEffect(()=>{handlers.current=props})
  const {project,floorPlan,enabled,snapEnabled,gridSize}=props
  useEffect(()=>{
    if(!enabled)return
    const canvas=gl.domElement,orbit=controls as unknown as {enabled:boolean}|null
    const ray=new Raycaster(),pointer=new Vector2(),point=new Vector3()
    const rooms=roomViews(project).rooms
    let suppressClick=false
    let drag: {pointerId:number;startX:number;startY:number;room:number;id:string;wall:'back'|'front'|'left'|'right';plane:Plane;grab:number;active:boolean;orbitEnabled:boolean;candidate:number|null}|null=null
    function cast(event:PointerEvent){const r=canvas.getBoundingClientRect();pointer.set((event.clientX-r.left)/r.width*2-1,-(event.clientY-r.top)/r.height*2+1);ray.setFromCamera(pointer,camera);return r}
    function visible(object:Object3D){for(let p:Object3D|null=object;p;p=p.parent)if(!p.visible)return false;return true}
    function finish(message=''){
      const previous=drag;drag=null
      if(!previous)return
      if(orbit)orbit.enabled=previous.orbitEnabled
      if(canvas.hasPointerCapture(previous.pointerId))canvas.releasePointerCapture(previous.pointerId)
      canvas.style.cursor='';handlers.current.onPreview(null)
      if(message)handlers.current.onFeedback(message)
    }
    function down(event:PointerEvent){
      suppressClick=false
      if(drag||event.button!==0||!event.isPrimary)return
      cast(event)
      const hit=ray.intersectObjects(scene.children,true).find(h=>visible(h.object))
      let node:Object3D|null=hit?.object??null
      while(node&&!node.userData.openingId)node=node.parent
      if(!node)return
      const id=node.userData.openingId as string
      let owner:Object3D|null=node
      while(owner&&owner.userData.roomIndex===undefined)owner=owner.parent
      const index=owner?.userData.roomIndex,room=rooms.find(r=>r.index===index),opening=room?.openings.find(o=>o.id===id)
      if(!room||!opening)return
      const t=wallTransform(opening.wall,room.room.width,room.room.length)
      const plane=floorPlan ? new Plane(new Vector3(0,1,0),0) : new Plane().setFromNormalAndCoplanarPoint(new Vector3(Math.sin(t.rotation),0,Math.cos(t.rotation)),new Vector3(room.x+t.x,0,room.z+t.z))
      if(!ray.ray.intersectPlane(plane,point))return
      event.preventDefault();event.stopImmediatePropagation();suppressClick=true
      drag={pointerId:event.pointerId,startX:event.clientX,startY:event.clientY,room:room.index,id,wall:opening.wall,plane,
        grab:wallOffsetAt(opening.wall,room.room.width,room.room.length,room.x,point.x,point.z,room.z)-opening.offset,
        active:false,orbitEnabled:orbit?.enabled??true,candidate:null}
      if(orbit)orbit.enabled=false
      canvas.setPointerCapture(event.pointerId)
      handlers.current.onSelect(room.index,id)
    }
    function move(event:PointerEvent){
      if(!drag||drag.pointerId!==event.pointerId)return
      event.preventDefault();event.stopImmediatePropagation()
      if(!drag.active&&Math.hypot(event.clientX-drag.startX,event.clientY-drag.startY)<4)return
      drag.active=true;cast(event)
      if(!ray.ray.intersectPlane(drag.plane,point)){drag.candidate=null;return}
      const room=rooms[drag.room]
      let offset=wallOffsetAt(drag.wall,room.room.width,room.room.length,room.x,point.x,point.z,room.z)-drag.grab
      if(snapEnabled)offset=snapToGrid(offset,gridSize)
      const next=moveOpening(project,drag.room,drag.id,offset)
      drag.candidate=typeof next==='string'?null:offset
      handlers.current.onPreview(typeof next==='string'?null:next)
      canvas.style.cursor=typeof next==='string'?'not-allowed':'grabbing'
      handlers.current.onFeedback(typeof next==='string'?next:'Valid opening position — release to place. Escape cancels.')
    }
    function up(event:PointerEvent){
      if(!drag||drag.pointerId!==event.pointerId)return
      if(drag.active)move(event)
      event.preventDefault();event.stopImmediatePropagation()
      const current=drag,r=canvas.getBoundingClientRect()
      const inside=event.clientX>=r.left&&event.clientX<=r.right&&event.clientY>=r.top&&event.clientY<=r.bottom
      finish(current.active?'Opening move cancelled.':'')
      if(current.active&&inside&&current.candidate!==null)handlers.current.onMove(current.room,current.id,current.candidate)
    }
    function cancel(event:PointerEvent){if(drag?.pointerId===event.pointerId)finish('Opening move cancelled.')}
    function key(event:KeyboardEvent){if(event.key==='Escape'&&drag){event.preventDefault();finish('Opening move cancelled.')}}
    function blur(){finish('Opening move cancelled.')}
    function click(event:MouseEvent){if(suppressClick){event.stopImmediatePropagation();suppressClick=false}}
    canvas.addEventListener('pointerdown',down,true);canvas.addEventListener('pointermove',move,true);canvas.addEventListener('pointerup',up,true)
    canvas.addEventListener('pointercancel',cancel,true);canvas.addEventListener('lostpointercapture',cancel,true);canvas.addEventListener('click',click,true)
    window.addEventListener('keydown',key);window.addEventListener('blur',blur)
    return ()=>{finish();canvas.removeEventListener('pointerdown',down,true);canvas.removeEventListener('pointermove',move,true);canvas.removeEventListener('pointerup',up,true);canvas.removeEventListener('pointercancel',cancel,true);canvas.removeEventListener('lostpointercapture',cancel,true);canvas.removeEventListener('click',click,true);window.removeEventListener('keydown',key);window.removeEventListener('blur',blur)}
  },[project,floorPlan,enabled,snapEnabled,gridSize,camera,gl,scene,controls])
  return null
}
