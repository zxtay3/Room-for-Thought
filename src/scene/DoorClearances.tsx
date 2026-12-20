import { Line } from '@react-three/drei'
import { clearanceColours } from '../lib/clearanceColours'
import { DoubleSide } from 'three'
import { doorSwingPolygon, doorBlocksFurniture } from '../lib/doorClearance'
import type { Opening } from '../lib/openings'
import type { FurnitureItem } from '../lib/furniture'
export default function DoorClearances({openings,width,length,furniture,floorColour}:{width:number;floorColour:string;openings:Opening[];length:number;furniture:FurnitureItem[]}) {
  return <group>{openings.filter(o=>o.kind==='door').map(door=>{
    // Clip the visual guide to all four interior boundaries.
    let polygon=doorSwingPolygon(door,length,width)
    for(const [axis,limit,sign] of [[0,width/2,1],[0,-width/2,-1],[1,length/2,1],[1,-length/2,-1]]) {
      const clipped:[number,number][]=[]
      for(let i=0;i<polygon.length;i++){
        const a=polygon[i],b=polygon[(i+1)%polygon.length]
        const insideA=sign*(a[axis]-limit)<=0,insideB=sign*(b[axis]-limit)<=0
        if(insideA)clipped.push(a)
        if(insideA!==insideB){const t=(limit-a[axis])/(b[axis]-a[axis]);clipped.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])])}
      }
      polygon=clipped
    }
    const points:number[]=[]
    for(let i=1;i<polygon.length-1;i++)for(const p of [polygon[0],polygon[i],polygon[i+1]])points.push(p[0],.02,p[1])
    const blocked=furniture.some(item=>doorBlocksFurniture(item,door,length,width))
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
