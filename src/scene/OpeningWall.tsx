import { DOOR_FRAME, doorHinge, DOOR_THICKNESS } from '../lib/doorClearance'
import { DoubleSide } from 'three'
import { wallPieces } from '../lib/openings'
import type { Opening } from '../lib/openings'

type Props = { excluded?: {low:number;high:number}[]; selectedOpeningId?: string; onOpeningSelect?: (id:string)=>void; width: number; height: number; thickness: number; openings: Opening[]; wallColor: string }
export default function OpeningWall({excluded=[],selectedOpeningId,onOpeningSelect,width,height,thickness,openings,wallColor}: Props) {
  const frame = DOOR_FRAME
  return <group>
    {wallPieces(width,height,[...openings,...excluded.map((e,i)=>({id:`excluded-${i}`,kind:'window' as const,wall:'back' as const,offset:(Math.max(-width/2,e.low)+Math.min(width/2,e.high))/2,width:Math.min(width/2,e.high)-Math.max(-width/2,e.low),height,sillHeight:0}))]).map((p) => <mesh castShadow receiveShadow key={`${p.x},${p.y}`} position={[p.x,p.y,0]}>
      <boxGeometry args={[p.width,p.height,thickness]} />
      <meshStandardMaterial color={wallColor} />
    </mesh>)}
    {openings.filter(o=>!o.passage).map(o => <group key={o.id} userData={{openingId:o.id}} position={[o.offset,o.sillHeight,0]} onClick={event=>{
      if(onOpeningSelect){event.stopPropagation();onOpeningSelect(o.id)}
    }}>
      {[-1,1].map(side => <mesh castShadow receiveShadow key={side} position={[side*(o.width-frame)/2,o.height/2,0]}>
        <boxGeometry args={[frame,o.height,thickness+0.02]} />
        <meshStandardMaterial color={selectedOpeningId===o.id ? '#3b82f6' : '#eee9df'} />
      </mesh>)}
      <mesh castShadow receiveShadow position={[0,o.height-frame/2,0]}>
        <boxGeometry args={[o.width-2*frame,frame,thickness+0.02]} />
        <meshStandardMaterial color={selectedOpeningId===o.id ? '#3b82f6' : '#eee9df'} />
      </mesh>
      {o.kind === 'window' ? <>
        <mesh castShadow receiveShadow position={[0,frame/2,0]}>
          <boxGeometry args={[o.width-2*frame,frame,thickness+0.02]} />
          <meshStandardMaterial color={selectedOpeningId===o.id ? '#3b82f6' : '#eee9df'} />
        </mesh>
        <mesh position={[0,o.height/2,0]}>
          <planeGeometry args={[o.width-2*frame,o.height-2*frame]} />
          <meshStandardMaterial color={selectedOpeningId===o.id ? '#3b82f6' : '#a6d5e7'} transparent opacity={0.25} depthWrite={false} side={DoubleSide} />
        </mesh>
      </> : <group position={[doorHinge(o).pivotX,0,0]} rotation={[0,doorHinge(o).rotation,0]}>
        {/* Fixed open panel makes the doorway visible; animation comes later. */}
        <mesh castShadow receiveShadow position={[doorHinge(o).panelX,(o.height-frame)/2,0]}>
          <boxGeometry args={[o.width-2*frame,o.height-frame,DOOR_THICKNESS]} />
          <meshStandardMaterial color={selectedOpeningId===o.id ? '#3b82f6' : '#98734f'} />
        </mesh>
      </group>}
    </group>)}
  </group>
}
