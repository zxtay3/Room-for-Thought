import { roomViews, canStandInLayout, layoutWalkStep } from '../lib/adjacentRooms'
import type { Project } from '../lib/projectStorage'
import { useEffect, useImperativeHandle, useRef, useState } from 'react'
import type { Ref } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Euler, Quaternion, Vector3 } from 'three'
import type { FurnitureItem } from '../lib/furniture'
import { findWalkStart } from '../lib/walkthrough'

export type WalkthroughActions = { enter: () => void; resume: () => void; exit: () => void }
export type WalkthroughStatus = { active: boolean; locked: boolean; message: string }
type Props={layoutProject:Project;activeRoomIndex:number;actions: Ref<WalkthroughActions>;onStatus: (status: WalkthroughStatus) => void;width:number;length:number;height:number;furniture:FurnitureItem[];onActive:(active:boolean)=>void}
export default function Walkthrough({layoutProject,activeRoomIndex,actions,onStatus,width,length,height,furniture,onActive}:Props) {
  const {camera,gl}=useThree()
  const [active,setActive]=useState(false),[locked,setLocked]=useState(false),[message,setMessage]=useState('')
  const session=useRef<{position:Vector3;quaternion:Quaternion}|null>(null)
  const keys=useRef(new Set<string>())
  const exitRef=useRef<()=>void>(()=>{})
  useEffect(()=>{
    function exit() {
      const saved=session.current
      session.current=null;keys.current.clear()
      if(document.pointerLockElement===gl.domElement) document.exitPointerLock()
      if(saved) {
        camera.position.copy(saved.position);camera.quaternion.copy(saved.quaternion)
      }
      setActive(false);setLocked(false);setMessage('');onActive(false)
    }
    exitRef.current=exit
    function lockChange(){const isLocked=document.pointerLockElement===gl.domElement;setLocked(isLocked);if(!isLocked)keys.current.clear()}
    function lockError(){if(!session.current)return;setMessage('Mouse-look was blocked. Click Resume to try again, or return to edit.');keys.current.clear()}
    function keyDown(e:KeyboardEvent){if(!session.current||document.pointerLockElement!==gl.domElement)return;if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)){e.preventDefault();e.stopImmediatePropagation();keys.current.add(e.code)}}
    function keyUp(e:KeyboardEvent){keys.current.delete(e.code)}
    function mouse(e:MouseEvent){if(!session.current||document.pointerLockElement!==gl.domElement)return;const rotation=new Euler().setFromQuaternion(camera.quaternion,'YXZ');rotation.y-=e.movementX*0.002;rotation.x=Math.max(-Math.PI/2+0.05,Math.min(Math.PI/2-0.05,rotation.x-e.movementY*0.002));rotation.z=0;camera.quaternion.setFromEuler(rotation)}
    function blur(){keys.current.clear();if(document.pointerLockElement===gl.domElement)document.exitPointerLock()}
    document.addEventListener('pointerlockchange',lockChange);document.addEventListener('pointerlockerror',lockError)
    window.addEventListener('keydown',keyDown,true);window.addEventListener('keyup',keyUp);window.addEventListener('mousemove',mouse);window.addEventListener('blur',blur)
    return ()=>{exit();document.removeEventListener('pointerlockchange',lockChange);document.removeEventListener('pointerlockerror',lockError);window.removeEventListener('keydown',keyDown,true);window.removeEventListener('keyup',keyUp);window.removeEventListener('mousemove',mouse);window.removeEventListener('blur',blur)}
  },[camera,gl,width,length,height,furniture,layoutProject,onActive])
  function lock(){
    const currentSession=session.current
    if(!currentSession)return
    setMessage('')
    try{
      const request=gl.domElement.requestPointerLock()
      request?.catch(()=>{
        if(session.current===currentSession)setMessage('Mouse-look permission was denied. Try Resume or return to edit.')
      })
    }catch{
      if(session.current===currentSession)setMessage('Mouse-look is unavailable in this browser. Return to edit to continue.')
    }
  }
  function enter(){
    if(!gl.domElement.requestPointerLock){setMessage('This browser does not support mouse-look.');return}
    const views=roomViews(layoutProject).rooms
    const candidates=[views[activeRoomIndex],...views.filter(r=>r.index!==activeRoomIndex)]
    let start: {x:number;z:number} | null = null
    for(const room of candidates){
      const local=findWalkStart(room.room.width,room.room.length,room.furniture)
      if(local && canStandInLayout(local.x+room.x,local.z+room.z,layoutProject)){start={x:local.x+room.x,z:local.z+room.z};break}
    }
    if(!start){setMessage('No free starting position found. Move furniture or enlarge the room.');return}
    session.current={position:camera.position.clone(),quaternion:camera.quaternion.clone()}
    camera.position.set(start.x,1.6,start.z);camera.quaternion.setFromEuler(new Euler(0,0,0,'YXZ'))
    keys.current.clear();setActive(true);onActive(true);lock()
  }
  useFrame((_,delta)=>{
    if(!session.current||document.pointerLockElement!==gl.domElement)return
    const pressed=keys.current
    const forward=Number(pressed.has('KeyW')||pressed.has('ArrowUp'))-Number(pressed.has('KeyS')||pressed.has('ArrowDown'))
    const right=Number(pressed.has('KeyD')||pressed.has('ArrowRight'))-Number(pressed.has('KeyA')||pressed.has('ArrowLeft'))
    if(!forward&&!right)return
    const direction=camera.getWorldDirection(new Vector3());direction.y=0;direction.normalize()
    const side=new Vector3(-direction.z,0,direction.x)
    const movement=direction.multiplyScalar(forward).addScaledVector(side,right).normalize().multiplyScalar(1.5*Math.min(delta,0.1))
    const next=layoutWalkStep(camera.position.x,camera.position.z,movement.x,movement.z,layoutProject)
    camera.position.set(next.x,1.6,next.z)
  })
  useImperativeHandle(actions, () => ({ enter, resume: lock, exit: () => exitRef.current() }))
  useEffect(() => { onStatus({active,locked,message}) }, [active,locked,message,onStatus])
  return null
}
