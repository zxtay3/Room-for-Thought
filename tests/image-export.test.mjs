import assert from 'node:assert/strict'
import {Buffer} from 'node:buffer'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import ts from 'typescript'
const data = code => 'data:text/javascript;base64,'+Buffer.from(code).toString('base64')
const compile = file => ts.transpileModule(readFileSync(new URL(file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText
const helperUrl=data(compile('../src/lib/imageExport.ts'))
const {canvasPng}=await import(helperUrl)
test('PNG encoding returns the image and propagates empty/blocked canvas failures',async()=>{
  const blob=new Blob(['image'],{type:'image/png'})
  assert.equal(await canvasPng({toBlob:(callback,type)=>{assert.equal(type,'image/png');callback(blob)}}),blob)
  await assert.rejects(canvasPng({toBlob:callback=>callback(null)}),/could not create/)
  await assert.rejects(canvasPng({toBlob:()=>{throw new Error('Blocked canvas')}}),/Blocked canvas/)
})

test('capture waits for clean scene state, renders before encoding, rejects concurrent requests and restores state',async()=>{
  const hooks={ref:{current:null},frame:null,cleanup:null}
  globalThis.exportTestHooks=hooks
  const react=data(`export const useRef=()=>globalThis.exportTestHooks.ref;
    export const useImperativeHandle=(ref,create)=>{ref.current=create()};
    export const useEffect=(create)=>{if(!globalThis.exportTestHooks.cleanup)globalThis.exportTestHooks.cleanup=create()}`)
  const fiber=data('export const useFrame=fn=>{globalThis.exportTestHooks.frame=fn}')
  const code=compile('../src/scene/ImageExporter.tsx').replace("from 'react'",`from '${react}'`).replace("from '@react-three/fiber'",`from '${fiber}'`).replace("from '../lib/imageExport'",`from '${helperUrl}'`)
  const {default:Exporter}=await import(data(code))
  const actions={current:null};let capturing=false
  const render=()=>Exporter({actions,capturing,onCapturing:value=>{capturing=value}})
  render()
  const result=actions.current.capture()
  assert(capturing)
  await assert.rejects(actions.current.capture(),/already running/)
  const calls=[];const blob=new Blob(['png'],{type:'image/png'})
  const scene={},camera={}
  const gl={render:(s,c)=>{assert.equal(s,scene);assert.equal(c,camera);calls.push('render')},domElement:{toBlob:callback=>{calls.push('encode');callback(blob)}}}
  hooks.frame({gl,scene,camera});assert.deepEqual(calls,[])
  render();hooks.frame({gl,scene,camera});hooks.frame({gl,scene,camera})
  assert.equal(await result,blob)
  await new Promise(resolve=>setTimeout(resolve,0))
  assert.deepEqual(calls,['render','encode']);assert.equal(capturing,false)
  render();const failed=actions.current.capture();render()
  hooks.frame({gl:{render:()=>{throw new Error('Context lost')}},scene,camera})
  await assert.rejects(failed,/Context lost/);assert.equal(capturing,false)
  render();const closing=actions.current.capture();hooks.cleanup()
  await assert.rejects(closing,/closed/)
  delete globalThis.exportTestHooks
})
