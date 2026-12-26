import { useLayoutEffect, useState } from 'react'
import { useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { MOUSE, OrthographicCamera, PerspectiveCamera, Vector3 } from 'three'

// Three.js cameras are mutable objects; update their projection after fitting.
function fitCamera(top: OrthographicCamera, viewHeight: number, aspect: number, height: number) {
  top.left = -viewHeight*aspect/2; top.right = viewHeight*aspect/2
  top.top = viewHeight/2; top.bottom = -viewHeight/2
  top.zoom = 1
  top.position.set(0,Math.max(height+5,15),0)
  top.up.set(0,0,-1)
  top.lookAt(0,0,0)
  top.updateProjectionMatrix()
}

export default function ViewCamera({measuring=false,floorPlan,walking,width,length,height}: {measuring?:boolean;floorPlan:boolean;walking:boolean;width:number;length:number;height:number}) {
  const {camera,set,size} = useThree()
  const [overview] = useState(() => camera)
  const [top] = useState(() => Object.assign(new OrthographicCamera(-1,1,1,-1,0.1,100), {manual:true}))
  const [overviewTarget] = useState(() => new Vector3(0,height/2,0))
  const [topTarget] = useState(() => new Vector3())
  useLayoutEffect(() => {
    if (floorPlan || walking || !(overview instanceof PerspectiveCamera)) return
    const aspect=size.width/Math.max(size.height,1)
    const vertical=overview.fov*Math.PI/360
    const angle=Math.min(vertical,Math.atan(Math.tan(vertical)*aspect))
    const distance=Math.hypot(width,length,height)/2/Math.sin(angle)*1.12
    overviewTarget.set(0,height/2,0)
    overview.position.copy(new Vector3(1,1.2,1).normalize().multiplyScalar(distance).add(overviewTarget))
    overview.lookAt(overviewTarget)
    overview.updateProjectionMatrix()
  },[width,length,height,size.width,size.height,floorPlan,walking,overview,overviewTarget])
  useLayoutEffect(() => {
    if (!floorPlan) return
    const aspect = size.width / Math.max(size.height,1)
    const viewHeight = Math.max(length + 0.3,(width + 0.3)/aspect)*1.2
    fitCamera(top,viewHeight,aspect,height)
    topTarget.set(0,0,0)
  },[floorPlan,width,length,height,size.width,size.height,top,topTarget])
  useLayoutEffect(() => {
    set({camera:floorPlan ? top : overview})
    return () => { set({camera:overview}) }
  },[floorPlan,overview,top,set])
  return <OrbitControls key={floorPlan ? 'plan' : 'overview'} makeDefault
    camera={floorPlan ? top : overview} enabled={!walking} enableRotate={!floorPlan} enablePan={!measuring}
    target={floorPlan ? topTarget : overviewTarget} enableDamping={false}
    minDistance={2} maxDistance={Math.max(30,Math.hypot(width,length)*3)} minZoom={0.5} maxZoom={8}
    maxPolarAngle={Math.PI/2-0.05}
    mouseButtons={floorPlan ? {LEFT:MOUSE.PAN,MIDDLE:MOUSE.DOLLY,RIGHT:MOUSE.PAN} : undefined}
    onChange={event => {
      if (event) (floorPlan ? topTarget : overviewTarget).copy(event.target.target)
    }} />
}
