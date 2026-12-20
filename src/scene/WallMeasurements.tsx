import { Html, Line } from '@react-three/drei'
import { wallMeasurements, formatClearance } from '../lib/measurements'
import type { FurnitureItem } from '../lib/furniture'
export default function WallMeasurements({item,width,length}:{item:FurnitureItem;width:number;length:number}) {
  return <group>{wallMeasurements(item,width,length).map(m => {
    const colour = m.distance < -.005 ? '#b42318' : '#254f80'
    const alongX = m.wall === 'Left' || m.wall === 'Right'
    return <group key={m.wall}>
      <Line points={[m.start,m.end]} color={colour} lineWidth={1.5} depthTest={false} raycast={() => {}} />
      {[m.start,m.end].map((p,i) => <Line key={i}
        points={alongX ? [[p[0],p[1],p[2]-.06],[p[0],p[1],p[2]+.06]] : [[p[0]-.06,p[1],p[2]],[p[0]+.06,p[1],p[2]]]}
        color={colour} lineWidth={1.5} depthTest={false} raycast={() => {}} />)}
      <Html position={m.label} center style={{pointerEvents:'none'}} zIndexRange={[5,0]}>
        <span className="wall-measurement-label" style={{color:colour}}>{m.wall}: {formatClearance(m.distance)}</span>
      </Html>
    </group>
  })}</group>
}
