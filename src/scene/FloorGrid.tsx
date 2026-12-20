import { useMemo } from 'react'
import { floorGridPositions } from '../lib/grid'

export default function FloorGrid({width,length,spacing}: {width:number;length:number;spacing:number}) {
  const positions = useMemo(() => floorGridPositions(width,length,spacing),[width,length,spacing])
  return <lineSegments raycast={() => {}}>
    <bufferGeometry>
      <bufferAttribute attach="attributes-position" args={[positions,3]} />
    </bufferGeometry>
    <lineBasicMaterial color="#526b61" transparent opacity={0.3} depthWrite={false} />
  </lineSegments>
}
