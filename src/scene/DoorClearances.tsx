import { Line } from '@react-three/drei'
import { clearanceColours } from '../lib/clearanceColours'
import { DoubleSide } from 'three'
import { doorSwingPolygon, doorBlocksFurniture } from '../lib/doorClearance'
import type { Opening } from '../lib/openings'
import type { FurnitureItem } from '../lib/furniture'
export default function DoorClearances({openings,length,furniture,floorColour}:{floorColour:string;openings:Opening[];length:number;furniture:FurnitureItem[]}) {
  return <group>{openings.filter(o=>o.kind==='door').map(door=>{
    // Clip the guide at the interior wall face; furniture cannot enter the wall.
    const source=doorSwingPolygon(door,length),polygon:[number,number][]=[]
    for(let i=0;i<source.length;i++){
      const a=source[i],b=source[(i+1)%source.length],insideA=a[1]>=-length/2,insideB=b[1]>=-length/2
      if(insideA)polygon.push(a)
      if(insideA!==insideB){const t=(-length/2-a[1])/(b[1]-a[1]);polygon.push([a[0]+t*(b[0]-a[0]),-length/2])}
    }
    const points:number[]=[]
    for(let i=1;i<polygon.length-1;i++)for(const p of [polygon[0],polygon[i],polygon[i+1]])points.push(p[0],.02,p[1])
    const blocked=furniture.some(item=>doorBlocksFurniture(item,door,length))
    const colours=clearanceColours(floorColour,blocked)
    const outline = [...polygon,polygon[0]].filter(Boolean).map(p => [p[0],.025,p[1]] as [number,number,number])
    return <group key={door.id}>
      <mesh raycast={()=>{}}>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[new Float32Array(points),3]} /></bufferGeometry>
      <meshBasicMaterial color={colours.fill} toneMapped={false} transparent opacity={.48} side={DoubleSide} depthWrite={false} />
      </mesh>
      {outline.length > 1 && <Line points={outline} color={colours.outline} lineWidth={3}
        toneMapped={false} depthWrite={false} raycast={()=>{}} />}
    </group>
  })}</group>
}
