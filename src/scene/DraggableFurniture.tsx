import { blocksDoor } from '../lib/doorClearance'
import type { Opening } from '../lib/openings'
import WallMeasurements from './WallMeasurements'
import { snapToGrid } from '../lib/grid'
import { useEffect, useState } from 'react'
import { useThree } from '@react-three/fiber'
import { Plane, Raycaster, Vector2, Vector3 } from 'three'
import type { Object3D } from 'three'
import { furnitureDimensions } from '../lib/furniture'
import type { FurnitureItem } from '../lib/furniture'
import { validPlacement } from '../lib/placement'
import HouseholdFurniture from './HouseholdFurniture'
import Table from './Table'
import Chair from './Chair'
import ModelChair from './ModelChair'

type Props = {
  originX: number
  roomIndex: number
  openings: Opening[]
  cleanRender: boolean
  showMeasurements: boolean
  snapEnabled: boolean
  gridSize: number
  enabled: boolean
  furniture: FurnitureItem[]; width: number; length: number; revision: string
  selectedId: string | null; onSelect: (id: string | null) => void
  onMove: (id: string, x: number, z: number) => void
  onFeedback: (text: string) => void
}
type Preview = { item: FurnitureItem; valid: boolean }
export default function DraggableFurniture({originX,roomIndex,openings,cleanRender,showMeasurements,snapEnabled,gridSize,enabled,furniture,width,length,revision,selectedId,onSelect,onMove,onFeedback}: Props) {
  const { camera, gl, scene, controls } = useThree()
  const [preview,setPreview] = useState<Preview | null>(null)
  useEffect(() => {
    if (!enabled) return
    const canvas = gl.domElement
    const orbit = controls as unknown as { enabled: boolean } | null
    const ray = new Raycaster(), pointer = new Vector2(), point = new Vector3()
    const floor = new Plane(new Vector3(0,1,0),0)
    let suppressClick = false
    let drag: {item: FurnitureItem; pointerId: number; startX: number; startY: number;
      offsetX: number; offsetZ: number; active: boolean; enabled: boolean; candidate: Preview | null} | null = null
    function rayAt(event: PointerEvent) {
      const rect = canvas.getBoundingClientRect()
      pointer.set((event.clientX-rect.left)/rect.width*2-1, -(event.clientY-rect.top)/rect.height*2+1)
      ray.setFromCamera(pointer,camera)
      return rect
    }
    function visible(object: Object3D): boolean {
      for (let node: Object3D | null=object; node; node=node.parent) if (!node.visible) return false
      return true
    }
    function finish(message = '') {
      const previous = drag
      drag = null
      if (!previous) return
      if (orbit) orbit.enabled = previous.enabled
      if (canvas.hasPointerCapture(previous.pointerId)) canvas.releasePointerCapture(previous.pointerId)
      canvas.style.cursor = ''
      setPreview(null)
      if (message) onFeedback(message)
    }
    function down(event: PointerEvent) {
      if (drag || event.button !== 0 || !event.isPrimary) return
      suppressClick = false
      rayAt(event)
      const hit = ray.intersectObjects(scene.children,true).find(h => visible(h.object))
      let node: Object3D | null = hit?.object ?? null
      while (node && !node.userData.furnitureId) node=node.parent
      let owner: Object3D | null = node
      while(owner && owner.userData.roomIndex === undefined) owner=owner.parent
      if(owner?.userData.roomIndex !== roomIndex)return
      const item=furniture.find(i => i.id === node?.userData.furnitureId)
      if (!item || !ray.ray.intersectPlane(floor,point)) return
      event.preventDefault(); event.stopImmediatePropagation()
      suppressClick = true
      drag={item,pointerId:event.pointerId,startX:event.clientX,startY:event.clientY,
        offsetX:point.x-originX-item.x,offsetZ:point.z-item.z,active:false,enabled:orbit?.enabled ?? true,candidate:null}
      if (orbit) orbit.enabled=false
      canvas.setPointerCapture(event.pointerId)
      onSelect(item.id)
    }
    function move(event: PointerEvent) {
      if (!drag || drag.pointerId !== event.pointerId) return
      event.preventDefault(); event.stopImmediatePropagation()
      if (!drag.active && Math.hypot(event.clientX-drag.startX,event.clientY-drag.startY)<4) return
      drag.active=true
      rayAt(event)
      if (!ray.ray.intersectPlane(floor,point)) { drag.candidate=null; return }
      const item={...drag.item,x:point.x-originX-drag.offsetX,z:point.z-drag.offsetZ}
      if (snapEnabled) {
        item.x = snapToGrid(item.x,gridSize)
        item.z = snapToGrid(item.z,gridSize)
      }
      drag.candidate={item,valid:validPlacement(item,furniture,width,length,openings)}
      setPreview(drag.candidate)
      canvas.style.cursor='grabbing'
      onFeedback(drag.candidate.valid ? 'Valid placement — release to place. Escape cancels.' : blocksDoor(item,openings,length,width) ? 'This would block the door.' : 'Invalid placement — outside the room or overlapping furniture.')
    }
    function up(event: PointerEvent) {
      if (!drag || drag.pointerId !== event.pointerId) return
      if (drag.active) move(event)
      event.preventDefault(); event.stopImmediatePropagation()
      const current=drag
      const rect=canvas.getBoundingClientRect()
      const inside=event.clientX>=rect.left && event.clientX<=rect.right && event.clientY>=rect.top && event.clientY<=rect.bottom
      const candidate=current.candidate
      finish(current.active ? 'Placement cancelled; original position restored.' : '')
      if (current.active && inside && candidate?.valid) {
        onMove(current.item.id,candidate.item.x,candidate.item.z)
        onFeedback('Furniture placed.')
      }
    }
    function cancel(event: PointerEvent) { if (drag?.pointerId===event.pointerId) finish('Drag cancelled.') }
    function key(event: KeyboardEvent) { if (event.key==='Escape' && drag) {event.preventDefault();finish('Drag cancelled.')} }
    function blur() { finish('Drag cancelled.') }
    function click(event: MouseEvent) {
      if (suppressClick) { event.stopImmediatePropagation(); suppressClick = false }
    }
    canvas.addEventListener('click',click,true)
    canvas.addEventListener('pointerdown',down,true)
    canvas.addEventListener('pointermove',move,true)
    canvas.addEventListener('pointerup',up,true)
    canvas.addEventListener('pointercancel',cancel,true)
    canvas.addEventListener('lostpointercapture',cancel,true)
    window.addEventListener('keydown',key)
    window.addEventListener('blur',blur)
    return () => {
      finish()
      canvas.removeEventListener('click',click,true)
      canvas.removeEventListener('pointerdown',down,true)
      canvas.removeEventListener('pointermove',move,true)
      canvas.removeEventListener('pointerup',up,true)
      canvas.removeEventListener('pointercancel',cancel,true)
      canvas.removeEventListener('lostpointercapture',cancel,true)
      window.removeEventListener('keydown',key)
      window.removeEventListener('blur',blur)
    }
  },[originX,roomIndex,openings,snapEnabled,gridSize,enabled,camera,gl,scene,controls,furniture,width,length,revision,onSelect,onMove,onFeedback])
  const measuredItem = preview?.item.id === selectedId ? preview.item : furniture.find(item => item.id === selectedId)
  return <>{furniture.map(item => {
    const moving=!cleanRender && preview?.item.id===item.id ? preview : null
    const displayed=moving?.item ?? item
    const dimensions=furnitureDimensions(item)
    return <group key={item.id} userData={{furnitureId:item.id}}
      position={[displayed.x,0,displayed.z]} rotation={[0,item.rotation*Math.PI/180,0]}>
      {item.kind==='table' ? <Table {...dimensions} colour={item.colour} opacity={moving ? 0.5 : 1} />
        : item.kind==='diningChair' ? <ModelChair selected={selectedId===item.id} opacity={moving ? 0.5 : 1} />
        : item.kind==='sofa' || item.kind==='bed' || item.kind==='wardrobe' ? <HouseholdFurniture kind={item.kind} {...dimensions} colour={item.colour} opacity={moving ? 0.5 : 1} />
        : <Chair {...dimensions} colour={item.colour} opacity={moving ? 0.5 : 1} />}
      {!cleanRender && selectedId===item.id && item.kind!=='diningChair' && <lineLoop raycast={() => {}} position={[0,.02,0]}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[new Float32Array([
            -dimensions.width/2,0,-dimensions.depth/2, dimensions.width/2,0,-dimensions.depth/2,
            dimensions.width/2,0,dimensions.depth/2, -dimensions.width/2,0,dimensions.depth/2,
          ]),3]} />
        </bufferGeometry>
        <lineBasicMaterial color="#2563eb" depthTest={false} />
      </lineLoop>}
      {moving && <mesh position={[0,0.015,0]} rotation={[-Math.PI/2,0,0]} raycast={() => {}}>
        <planeGeometry args={[dimensions.width,dimensions.depth]} />
        <meshBasicMaterial color={moving.valid ? '#22c55e' : '#ef4444'} transparent opacity={0.65} depthWrite={false} />
      </mesh>}
    </group>
  })}
    {showMeasurements && measuredItem && <WallMeasurements item={measuredItem} width={width} length={length} />}
  </>
}
