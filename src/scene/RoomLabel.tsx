import { useEffect, useMemo } from 'react'
import { CanvasTexture, SRGBColorSpace } from 'three'
import { roomAreaLabel } from '../lib/roomNames'

// Render into the WebGL scene so PNG exports include the same room labels.
export default function RoomLabel({name,width,length,height}: {name:string;width:number;length:number;height:number}) {
  const texture=useMemo(()=>{
    const canvas=document.createElement('canvas')
    canvas.width=768;canvas.height=192
    const ctx=canvas.getContext('2d')!
    ctx.fillStyle='rgba(255,255,255,0.92)';ctx.fillRect(0,0,768,192)
    ctx.fillStyle='#243d35';ctx.textAlign='center';ctx.textBaseline='middle'
    let size=54
    ctx.font=`600 ${size}px sans-serif`
    while(ctx.measureText(name).width>720 && size>18){size-=2;ctx.font=`600 ${size}px sans-serif`}
    ctx.fillText(name,384,68,720)
    ctx.font='40px sans-serif';ctx.fillText(roomAreaLabel(width,length),384,135)
    const result=new CanvasTexture(canvas);result.colorSpace=SRGBColorSpace
    return result
  },[name,width,length])
  useEffect(()=>()=>texture.dispose(),[texture])
  const labelWidth=Math.min(width*.8,2.6,length*2)
  const labelHeight=labelWidth/4
  return <mesh position={[0,height+.05,-length/2+labelHeight/2+.08]} rotation={[-Math.PI/2,0,0]} renderOrder={1000} raycast={()=>{}}>
    <planeGeometry args={[labelWidth,labelHeight]} />
    <meshBasicMaterial map={texture} transparent depthTest={false} depthWrite={false} toneMapped={false} />
  </mesh>
}
