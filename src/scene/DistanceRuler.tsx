import { useEffect, useReducer, useRef } from 'react'
import { Html } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { Plane, Raycaster, Vector2, Vector3 } from 'three'
import { emptyRuler, rulerDistance, rulerStep } from '../lib/ruler'

export default function DistanceRuler({visible,onExit}: {visible:boolean;onExit:()=>void}) {
  const {camera,gl,size}=useThree()
  const [state,dispatch]=useReducer(rulerStep,emptyRuler)
  const svg=useRef<SVGSVGElement>(null)
  useEffect(()=>{
    const canvas=gl.domElement,ray=new Raycaster(),pointer=new Vector2(),point=new Vector3()
    const floor=new Plane(new Vector3(0,1,0),0)
    const previousCursor=canvas.style.cursor
    canvas.style.setProperty('cursor','crosshair')
    let down:{x:number;y:number;id:number}|null=null
    function at(event:PointerEvent){
      const rect=canvas.getBoundingClientRect()
      pointer.set((event.clientX-rect.left)/rect.width*2-1,1-(event.clientY-rect.top)/rect.height*2)
      ray.setFromCamera(pointer,camera)
      return ray.ray.intersectPlane(floor,point) ? {x:point.x,z:point.z} : null
    }
    function start(event:PointerEvent){
      if(event.button!==0||!event.isPrimary)return
      event.preventDefault();event.stopImmediatePropagation()
      down={x:event.clientX,y:event.clientY,id:event.pointerId}
    }
    function move(event:PointerEvent){const p=at(event);if(p)dispatch({type:'hover',point:p})}
    function end(event:PointerEvent){
      if(!down||down.id!==event.pointerId)return
      event.preventDefault();event.stopImmediatePropagation()
      const click=Math.hypot(event.clientX-down.x,event.clientY-down.y)<4
      down=null
      const p=at(event)
      if(click&&p)dispatch({type:'click',point:p})
    }
    function suppress(event:MouseEvent){event.stopImmediatePropagation()}
    function cancel(){down=null}
    function key(event:KeyboardEvent){if(event.key==='Escape'){event.preventDefault();onExit()}}
    canvas.addEventListener('pointerdown',start,true);canvas.addEventListener('pointermove',move,true)
    canvas.addEventListener('pointerup',end,true);canvas.addEventListener('click',suppress,true)
    canvas.addEventListener('pointercancel',cancel);canvas.addEventListener('pointerleave',cancel)
    window.addEventListener('keydown',key);window.addEventListener('blur',cancel)
    return ()=>{
      canvas.style.setProperty('cursor',previousCursor)
      canvas.removeEventListener('pointerdown',start,true);canvas.removeEventListener('pointermove',move,true)
      canvas.removeEventListener('pointerup',end,true);canvas.removeEventListener('click',suppress,true)
      canvas.removeEventListener('pointercancel',cancel);canvas.removeEventListener('pointerleave',cancel)
      window.removeEventListener('keydown',key);window.removeEventListener('blur',cancel)
    }
  },[camera,gl,onExit])
  const end=state.end??state.hover??state.start
  useFrame(()=>{
    if(!svg.current||!state.start||!end)return
    camera.updateMatrixWorld()
    const screen=(p:{x:number;z:number})=>{const v=new Vector3(p.x,0,p.z).project(camera);return [(v.x+1)*size.width/2,(1-v.y)*size.height/2]}
    const [x1,y1]=screen(state.start),[x2,y2]=screen(end)
    const root=svg.current
    root.children[0].setAttribute('d',`M${x1},${y1}L${x2},${y2}`)
    for(const [i,x,y] of [[1,x1,y1],[2,x2,y2]]){root.children[i].setAttribute('cx',String(x));root.children[i].setAttribute('cy',String(y))}
    root.children[3].setAttribute('transform',`translate(${Math.max(55,Math.min(size.width-55,(x1+x2)/2))},${Math.max(16,Math.min(size.height-16,(y1+y2)/2-18))})`)
  })
  if(!visible)return null
  return <Html fullscreen calculatePosition={(_object,_camera,viewport)=>[viewport.width/2,viewport.height/2]} style={{pointerEvents:'none'}} zIndexRange={[30,30]}>
    <div role="status" className="ruler-instructions">{!state.start ? 'Click the first point.' : !state.end ? 'Click the second point.' : 'Click to start another measurement.'} Escape exits.</div>
    {state.start&&end&&<svg ref={svg} width={size.width} height={size.height} className="distance-ruler" aria-label={`Distance: ${rulerDistance(state.start,end).toFixed(2)} m${state.end?'':' (preview)'}`}>
      <path fill="none" stroke="#b45309" strokeWidth="2" strokeDasharray={state.end?undefined:'5 4'} />
      <circle r="4" fill="#b45309" stroke="white" /><circle r="4" fill="#b45309" stroke="white" />
      <g><rect x="-50" y="-12" width="100" height="24" rx="4" fill="white" stroke="#b45309" />
        <text textAnchor="middle" dominantBaseline="central" fill="#78350f" fontSize="13" fontWeight="600">{rulerDistance(state.start,end).toFixed(2)} m</text></g>
    </svg>}
  </Html>
}
