import { useEffect, useImperativeHandle, useRef } from 'react'
import type { Ref } from 'react'
import { useFrame } from '@react-three/fiber'
import { canvasPng } from '../lib/imageExport'
export type ImageExportActions = { capture: () => Promise<Blob> }
type Pending = {resolve:(blob:Blob)=>void; reject:(error:Error)=>void; started:boolean}
export default function ImageExporter({actions,capturing,onCapturing}: {
  actions:Ref<ImageExportActions>; capturing:boolean; onCapturing:(value:boolean)=>void
}) {
  const pending = useRef<Pending | null>(null)
  useImperativeHandle(actions,() => ({capture:() => {
    if (pending.current) return Promise.reject(new Error('An image export is already running.'))
    return new Promise<Blob>((resolve,reject) => {
      pending.current={resolve,reject,started:false}
      onCapturing(true)
    })
  }}))
  useEffect(() => () => {
    pending.current?.reject(new Error('The room view closed before image export finished.'))
    pending.current=null
  },[])
  useFrame(({gl,scene,camera}) => {
    const request=pending.current
    if (!capturing || !request || request.started) return
    request.started=true
    try {
      // This frame runs after React applied the clean rendering props/materials.
      // Read immediately after rendering; no preserveDrawingBuffer is needed.
      gl.render(scene,camera)
      canvasPng(gl.domElement).then(request.resolve,request.reject).finally(() => {
        if (pending.current===request) {pending.current=null;onCapturing(false)}
      })
    } catch (error) {
      pending.current=null;onCapturing(false)
      request.reject(error instanceof Error ? error : new Error('Image export failed.'))
    }
  })
  return null
}
