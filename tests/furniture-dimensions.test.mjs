import {Buffer} from 'node:buffer'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {dirname,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import test from 'node:test'
import ts from 'typescript'

// Load the actual TypeScript helpers without introducing another test dependency.
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../src/lib')
const cache = new Map()
function moduleUrl(file) {
  if (cache.has(file)) return cache.get(file)
  let code = ts.transpileModule(readFileSync(file,'utf8'), {compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText
  code = code.replace(/from ['"](\.\/[^'"]+)['"]/g, (_,p) => `from '${moduleUrl(resolve(dirname(file),p+'.ts'))}'`)
  const url = 'data:text/javascript;base64,'+Buffer.from(code).toString('base64')
  cache.set(file,url)
  return url
}
const load = name => import(moduleUrl(resolve(root,name+'.ts')))
const {parseProject,saveProject,loadProject} = await load('projectStorage')
const {furnitureDimensions,validDimensions} = await load('furniture')
const {validPlacement} = await load('placement')
const {findDuplicatePosition} = await load('collision')
const {wallMeasurements} = await load('measurements')
const {canStand} = await load('walkthrough')
const {createHistory,historyReducer} = await load('history')
const {defaultLighting} = await load('lighting')
const {defaultFinishes} = await load('finishes')
const item = {id:'table',kind:'table',x:0,z:0,rotation:0}
const resized = {...item,dimensions:{width:2,depth:1,height:1}}
const project = {version:6,room:{width:6,length:6,height:2.6},furniture:[resized],openings:[],finishes:defaultFinishes,lighting:defaultLighting}

test('custom sizes round-trip and legacy versions retain default sizes', () => {
  let text
  const storage = {setItem:(_,value)=>{text=value},getItem:()=>text}
  saveProject(storage,project)
  assert.deepEqual(loadProject(storage),project)
  for (const version of [1,2,3,4,5]) {
    const parsed=parseProject(JSON.stringify({...project,version,furniture:[item],table:item}))
    assert.equal(parsed.version,6)
    assert.equal(furnitureDimensions(parsed.furniture[0]).width,1.2)
  }
})

test('invalid and fixed-model dimensions are rejected on import', () => {
  for (const dimensions of [{width:0,depth:1,height:1},{width:2,depth:1},{width:'2',depth:1,height:1},{width:2,depth:1,height:20}]) {
    assert.throws(()=>parseProject(JSON.stringify({...project,furniture:[{...item,dimensions}]})))
  }
  assert.throws(()=>parseProject(JSON.stringify({...project,furniture:[{...resized,kind:'diningChair'}]})))
  assert(validDimensions('chair',{width:.3,depth:.3,height:.6}))
  assert(!validDimensions('chair',{width:.3,depth:.3,height:.2}))
})

test('resizing updates collision, rotated bounds, wall measurements and walking', () => {
  const other={id:'other',kind:'chair',x:1.2,z:0,rotation:0}
  assert(validPlacement(item,[item,other],4,4))
  assert(!validPlacement(resized,[item,other],4,4))
  assert(!validPlacement({...resized,x:1.1},[item],4,4))
  assert(!validPlacement({...resized,z:1.1,rotation:90},[item],4,4))
  assert.equal(wallMeasurements(resized,4,4)[1].distance,1)
  assert(Math.abs(wallMeasurements({...resized,rotation:90},4,4)[1].distance-1.5)<1e-9)
  assert(canStand(.9,0,4,4,[item]))
  assert(!canStand(.9,0,4,4,[resized]))
  assert.throws(()=>parseProject(JSON.stringify({...project,room:{width:1,length:1,height:2.6}})))
  assert.throws(()=>parseProject(JSON.stringify({...project,furniture:[resized,other]})))
})

test('duplicates preserve custom size without modifying the source', () => {
  const before=JSON.stringify(resized)
  const copy=findDuplicatePosition(6,6,[resized],resized,'copy')
  assert(copy)
  assert.deepEqual(copy.dimensions,resized.dimensions)
  assert.equal(copy.id,'copy')
  assert(validPlacement(copy,[resized],6,6))
  assert.equal(JSON.stringify(resized),before)
})

test('a grouped resize makes one undo step and restores dimensions on redo', () => {
  let state=createHistory({...project,furniture:[item]})
  state=historyReducer(state,{type:'begin'})
  for(const width of [1.4,1.6,2]) state=historyReducer(state,{type:'edit',update:p=>({...p,furniture:[{...resized,dimensions:{...resized.dimensions,width}}]})})
  state=historyReducer(state,{type:'end'})
  assert.equal(state.past.length,1)
  state=historyReducer(state,{type:'undo'})
  assert.equal(furnitureDimensions(state.present.furniture[0]).width,1.2)
  state=historyReducer(state,{type:'redo'})
  assert.deepEqual(state.present.furniture[0].dimensions,resized.dimensions)
})
