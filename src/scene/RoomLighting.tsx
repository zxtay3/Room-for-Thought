import { useMemo } from 'react'
import { Object3D } from 'three'
import { lightRig } from '../lib/lighting'
import type { Lighting } from '../lib/lighting'
export default function RoomLighting({width,length,height,lighting}: {width:number;length:number;height:number;lighting:Lighting}) {
  const rig=lightRig(width,length,height,lighting.direction)
  const target=useMemo(() => {const object=new Object3D();object.position.set(0,height/2,0);return object},[height])
  return <>
    <hemisphereLight args={['#f2f6ff','#c9baa4',0.7]} />
    <primitive object={target} />
    <directionalLight key={`${width},${length},${height}`} target={target}
      position={rig.position} intensity={lighting.intensity} castShadow={lighting.shadows}
      shadow-mapSize-width={2048} shadow-mapSize-height={2048}
      shadow-camera-left={-rig.radius} shadow-camera-right={rig.radius}
      shadow-camera-top={rig.radius} shadow-camera-bottom={-rig.radius}
      shadow-camera-near={0.1} shadow-camera-far={rig.distance+rig.radius+1}
      shadow-bias={-0.0001} shadow-normalBias={0.015} />
  </>
}
