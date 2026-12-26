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
const project = {version:10,room:{width:6,length:6,height:2.6},furniture:[resized],openings:[],finishes:defaultFinishes,lighting:defaultLighting}

test('custom sizes round-trip and legacy versions retain default sizes', () => {
  let text
  const storage = {setItem:(_,value)=>{text=value},getItem:()=>text}
  saveProject(storage,project)
  assert.deepEqual(loadProject(storage),project)
  for (const version of [1,2,3,4,5,6,7,8,9]) {
    const parsed=parseProject(JSON.stringify({...project,version,furniture:[item],table:item}))
    assert.equal(parsed.version,10)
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

const {parseNumericDraft,numericFurnitureEdit} = await load('numericEdit')
test('numeric drafts accept decimals and reject incomplete, nonfinite and out-of-range input', () => {
  assert.equal(parseNumericDraft('1.37',.3,3),1.37)
  assert.equal(parseNumericDraft(' -.25 ',-2,2),-.25)
  assert.equal(parseNumericDraft('1.',0,3),1)
  for (const text of ['', ' ', '-', '.', 'NaN', 'Infinity', '1e3', '0x10', '1,3', '4']) {
    assert.equal(typeof parseNumericDraft(text,0,3),'string')
  }
})

test('exact edits preserve fractional values and reject invalid placement without clamping', () => {
  const edit=numericFurnitureEdit(item,'width',1.37,[item],4,4)
  assert.equal(edit.dimensions.width,1.37)
  const moved=numericFurnitureEdit(item,'x',-.6372,[item],4,4)
  assert.equal(moved.x,-.6372)
  assert.equal(numericFurnitureEdit(item,'rotation',22.5,[item],4,4).rotation,22.5)
  assert.equal(typeof numericFurnitureEdit(item,'x',2,[item],4,4),'string')
  const edge={...item,x:1.4}
  assert.equal(typeof numericFurnitureEdit(edge,'rotation',45,[edge],4,4),'string')
  assert.equal(typeof numericFurnitureEdit(item,'rotation',361,[item],4,4),'string')
  assert.equal(typeof numericFurnitureEdit(item,'width',Infinity,[item],4,4),'string')
  const other={id:'other',kind:'chair',x:1.2,z:0,rotation:0}
  assert.equal(typeof numericFurnitureEdit(item,'width',2,[item,other],4,4),'string')
})

test('one exact edit produces one history step; identical blur resubmission creates none', () => {
  const changed=numericFurnitureEdit(item,'width',1.37,[item],4,4)
  let state=createHistory({...project,furniture:[item]})
  const apply={type:'edit',update:p=>({...p,furniture:[changed]})}
  state=historyReducer(state,apply)
  state=historyReducer(state,apply)
  assert.equal(state.past.length,1)
  state=historyReducer(state,{type:'undo'})
  assert.equal(furnitureDimensions(state.present.furniture[0]).width,1.2)
  state=historyReducer(state,{type:'redo'})
  assert.equal(furnitureDimensions(state.present.furniture[0]).width,1.37)
})

const {doorSwingPolygon,doorBlocksFurniture,hasBlockedDoor,DOOR_ANGLE,DOOR_FRAME,DOOR_THICKNESS,WALL_THICKNESS}=await load('doorClearance')
const {findFreeFurniture}=await load('collision')
const door={id:'door',kind:'door',wall:'back',offset:0,width:.9,height:2.1,sillHeight:0}
const blockingChair={id:'blocker',kind:'chair',x:-.1,z:-1.6,rotation:0,dimensions:{width:.3,depth:.3,height:.9}}

test('door sweep detects rotated/resized furniture and ignores windows and clear positions',()=>{
  assert(doorBlocksFurniture(blockingChair,door,4))
  assert(doorBlocksFurniture({...blockingChair,rotation:45},door,4))
  assert(!doorBlocksFurniture({...blockingChair,x:1},door,4))
  assert(!doorBlocksFurniture({...blockingChair,z:0},door,4))
  assert(!doorBlocksFurniture(blockingChair,{...door,kind:'window'},4))
  assert(!doorBlocksFurniture(blockingChair,{...door,offset:1},4))
  assert(hasBlockedDoor([blockingChair],[door],4))
})

test('sweep polygon contains every sampled panel corner at the displayed hinge and angle',()=>{
  const polygon=doorSwingPolygon(door,4)
  const hingeX=door.offset-door.width/2+DOOR_FRAME,hingeZ=-(4+WALL_THICKNESS)/2
  for(let i=0;i<=30;i++) for(const x of [0,door.width-2*DOOR_FRAME])for(const z of [-DOOR_THICKNESS/2,DOOR_THICKNESS/2]){
    const angle=DOOR_ANGLE*i/30,c=Math.cos(angle),s=Math.sin(angle)
    const p=[hingeX+x*c-z*s,hingeZ+x*s+z*c]
    for(let j=0;j<polygon.length;j++){
      const a=polygon[j],b=polygon[(j+1)%polygon.length]
      assert((b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])>=-1e-9)
    }
  }
})

test('placement, numeric edits, addition and duplication respect door clearance',()=>{
  assert(!validPlacement(blockingChair,[blockingChair],4,4,[door]))
  assert(validPlacement({...blockingChair,z:0},[blockingChair],4,4,[door]))
  assert.equal(numericFurnitureEdit({...blockingChair,z:0},'z',-1.6,[blockingChair],4,4,[door]),'This would block the door.')
  const added=findFreeFurniture(4,4,[], 'new','table',[door])
  assert(added&&!doorBlocksFurniture(added,door,4))
  const copy=findDuplicatePosition(4,4,[blockingChair],blockingChair,'copy',[door])
  assert(copy&&!doorBlocksFurniture(copy,door,4))
  assert(validPlacement(copy,[blockingChair],4,4,[door]))
})

test('blocked legacy layouts remain loadable and saveable for repair',()=>{
  const blocked={...project,version:5,room:{width:4,length:4,height:2.6},openings:[door],furniture:[{...blockingChair,dimensions:undefined}]}
  const loaded=parseProject(JSON.stringify(blocked))
  assert(hasBlockedDoor(loaded.furniture,loaded.openings,4))
  let text
  saveProject({setItem:(_,value)=>{text=value}},loaded)
  assert.deepEqual(parseProject(text),loaded)
})


test('full 90-degree sweep protects the previously unreserved space near the open panel',()=>{
  assert.equal(DOOR_ANGLE,Math.PI/2)
  const nearOpenPanel={...blockingChair,x:-.52,z:-1.4}
  assert(doorBlocksFurniture(nearOpenPanel,door,4))
  assert(!validPlacement(nearOpenPanel,[nearOpenPanel],4,4,[door]))
  assert(!doorBlocksFurniture({...nearOpenPanel,x:-.9},door,4))
})
const {clearanceColours}=await load('clearanceColours')
test('guide colours adapt to light and dark floors while keeping conflict colours distinct',()=>{
  for(const floor of ['#ffffff','#c2ad8d','#000000','#123456']){
    const clear=clearanceColours(floor,false),blocked=clearanceColours(floor,true)
    assert.notEqual(clear.fill,blocked.fill)
    assert.equal(clear.outline,blocked.outline)
  }
  assert.equal(clearanceColours('#ffffff',false).outline,'#111111')
  assert.equal(clearanceColours('#000000',false).outline,'#ffffff')
})

const {doorHinge}=await load('doorClearance')
test('right hinge mirrors the panel pivot, offset, rotation and clearance polygon',()=>{
  const left={...door,offset:.7,hingeSide:'left'},right={...left,hingeSide:'right'}
  const a=doorHinge(left),b=doorHinge(right)
  assert.equal(a.pivotX,-b.pivotX);assert.equal(a.panelX,-b.panelX);assert.equal(a.rotation,-b.rotation)
  // Both panels rotate inward at their fully open position.
  assert(-Math.sin(a.rotation)*a.panelX>0)
  assert(-Math.sin(b.rotation)*b.panelX>0)
  const pa=doorSwingPolygon(left,4),pb=doorSwingPolygon(right,4)
  for(const p of pa)assert(pb.some(q=>Math.abs(q[0]-(2*left.offset-p[0]))<1e-8&&Math.abs(q[1]-p[1])<1e-8))
  const nearLeft={...blockingChair,x:-.52,z:-1.4},nearRight={...nearLeft,x:.52}
  assert(doorBlocksFurniture(nearLeft,door,4))
  assert(!doorBlocksFurniture(nearRight,door,4))
  assert(doorBlocksFurniture(nearRight,{...door,hingeSide:'right'},4))
  assert(!doorBlocksFurniture(nearLeft,{...door,hingeSide:'right'},4))
})
test('hinges round-trip, old doors default left, and malformed hinge sides are rejected',()=>{
  const input={...project,openings:[{...door,hingeSide:'right'}]}
  assert.equal(parseProject(JSON.stringify(input)).openings[0].hingeSide,'right')
  for(const version of [3,4,5,6])assert.equal(parseProject(JSON.stringify({...input,version,openings:[door]})).openings[0].hingeSide,'left')
  for(const hingeSide of ['middle',null,12])assert.throws(()=>parseProject(JSON.stringify({...input,openings:[{...door,hingeSide}]})))
  let text
  saveProject({setItem:(_,value)=>{text=value}},input)
  assert.deepEqual(parseProject(text),input)
})
test('hinge selection is one undo step with redo restoring the right swing',()=>{
  const initial={...project,openings:[{...door,hingeSide:'left'}]}
  let state=createHistory(initial)
  state=historyReducer(state,{type:'edit',update:p=>({...p,openings:p.openings.map(o=>({...o,hingeSide:'right'}))})})
  assert.equal(state.past.length,1)
  state=historyReducer(state,{type:'undo'});assert.equal(state.present.openings[0].hingeSide,'left')
  state=historyReducer(state,{type:'redo'});assert.equal(state.present.openings[0].hingeSide,'right')
})

const {WALLS,wallPoint,wallTransform,wallSpan}=await load('walls')
const {openingError}=await load('openings')
test('all four walls transform both hinges inward and detect furniture in non-square rooms',()=>{
  const width=6,length=4
  for(const wall of WALLS)for(const hingeSide of ['left','right']){
    const opening={...door,wall,hingeSide}
    const localX=hingeSide==='right' ? .1 : -.1
    const [x,z]=wallPoint(wall,width,length,localX,.475)
    const item={...blockingChair,x,z,rotation:((wallTransform(wall,width,length).rotation*180/Math.PI)%360+360)%360}
    assert(doorBlocksFurniture(item,opening,length,width),`${wall} ${hingeSide} misses blocker`)
    assert(!validPlacement(item,[item],width,length,[opening]))
    assert(!doorBlocksFurniture({...item,x:0,z:0},opening,length,width))
    const h=doorHinge(opening)
    const panelX=h.pivotX+Math.cos(h.rotation)*h.panelX
    const panelZ=-Math.sin(h.rotation)*h.panelX
    const p=wallPoint(wall,width,length,panelX,panelZ)
    assert(Math.abs(p[0])<width/2&&Math.abs(p[1])<length/2)
  }
})
test('opening limits use the chosen wall length and overlap checks are wall-specific',()=>{
  assert.equal(wallSpan('left',6,3),3)
  assert.equal(wallSpan('front',6,3),6)
  const wide={...door,width:4}
  assert.equal(openingError([wide],6,2.6,3),null)
  assert(openingError([{...wide,wall:'left'}],6,2.6,3))
  assert.equal(openingError([door,{...door,id:'second',wall:'front'}],6,2.6,3),null)
  assert(openingError([door,{...door,id:'second'}],6,2.6,3))
  assert(openingError([{...door,wall:'ceiling'}],6,2.6,3))
})
test('multi-wall designs round-trip and wall changes undo and redo',()=>{
  const openings=WALLS.map((wall,i)=>({...door,id:'door'+i,wall,hingeSide:i%2?'right':'left'}))
  const layout={...project,furniture:[],openings}
  assert.deepEqual(parseProject(JSON.stringify(layout)),layout)
  const withWindows={...layout,openings:WALLS.map((wall,i)=>({...door,id:'window'+i,kind:'window',wall,sillHeight:.8,height:1}))}
  assert.deepEqual(parseProject(JSON.stringify(withWindows)),withWindows)
  let state=createHistory({...project,openings:[door]})
  state=historyReducer(state,{type:'edit',update:p=>({...p,openings:[{...door,wall:'right'}]})})
  assert.equal(state.past.length,1)
  state=historyReducer(state,{type:'undo'});assert.equal(state.present.openings[0].wall,'back')
  state=historyReducer(state,{type:'redo'});assert.equal(state.present.openings[0].wall,'right')
  assert.throws(()=>parseProject(JSON.stringify({...layout,room:{width:6,length:2,height:2.6},openings:[{...door,wall:'left',width:3}]})))
})

const {roomViews,selectedRoomProject,updateRoomProject,connectingDoor,canStandInLayout,layoutWalkStep}=await load('adjacentRooms')
const twoRooms={...project,room:{width:4,length:3,height:2.6},furniture:[],openings:[],adjacent:{width:3,furniture:[],openings:[],finishes:defaultFinishes,connection:connectingDoor()}}
test('two-room coordinates leave exactly one wall thickness and edits retain room ownership',()=>{
  const {rooms,totalWidth}=roomViews(twoRooms)
  assert.equal(rooms.length,2)
  assert.equal(totalWidth,7.15)
  assert(Math.abs((rooms[1].x-1.5)-(rooms[0].x+2)-WALL_THICKNESS)<1e-9)
  const edited=updateRoomProject(twoRooms,1,p=>({...p,furniture:[item],room:{...p.room,width:3.5}}))
  assert.equal(edited.furniture.length,0)
  assert.equal(edited.adjacent.furniture[0].id,item.id)
  assert.equal(edited.adjacent.width,3.5)
  assert.equal(selectedRoomProject(edited,1).room.width,3.5)
  assert.equal(selectedRoomProject(edited,1).openings.at(-1).id,'shared-connecting-door')
  assert.equal(edited.adjacent.openings.length,0)
})
test('walkthrough crosses the shared doorway in both directions but not solid walls or the door panel',()=>{
  const {rooms}=roomViews(twoRooms)
  const wallX=rooms[1].x-twoRooms.adjacent.width/2-WALL_THICKNESS/2
  assert(canStandInLayout(wallX,0,twoRooms))
  const crossed=layoutWalkStep(wallX-.8,0,1.6,0,twoRooms)
  assert(crossed.x>wallX+.7)
  const returned=layoutWalkStep(crossed.x,0,-1.6,0,twoRooms)
  assert(returned.x<wallX-.7)
  const blocked=layoutWalkStep(wallX-.8,1,1.6,0,twoRooms)
  assert(blocked.x<wallX-.3)
  assert(!canStandInLayout(wallX,.35,twoRooms))
  assert(!canStandInLayout(wallX+.5,.45,twoRooms))
  assert(!canStandInLayout(0,1.4,twoRooms))
  const obstructed={...twoRooms,adjacent:{...twoRooms.adjacent,furniture:[{...item,x:-1,z:0}]}}
  assert(!canStandInLayout(rooms[1].x-1,0,obstructed))
})
test('two rooms and shared door save together and add/remove/edit operations undo atomically',()=>{
  assert.deepEqual(parseProject(JSON.stringify(twoRooms)),twoRooms)
  let text
  saveProject({setItem:(_,value)=>{text=value}},twoRooms)
  assert.deepEqual(parseProject(text),twoRooms)
  let state=createHistory({...project,furniture:[]})
  state=historyReducer(state,{type:'edit',update:()=>twoRooms})
  state=historyReducer(state,{type:'undo'});assert.equal(state.present.adjacent,undefined)
  state=historyReducer(state,{type:'redo'});assert.deepEqual(state.present,twoRooms)
  state=historyReducer(state,{type:'edit',update:p=>updateRoomProject(p,1,r=>({...r,furniture:[item]}))})
  assert.equal(state.present.adjacent.furniture.length,1)
  state=historyReducer(state,{type:'undo'});assert.equal(state.present.adjacent.furniture.length,0)
  state=historyReducer(state,{type:'edit',update:p=>{const next={...p};delete next.adjacent;return next}})
  state=historyReducer(state,{type:'undo'});assert.deepEqual(state.present,twoRooms)
})
test('malformed adjacent rooms and duplicate shared-wall openings are rejected',()=>{
  assert.throws(()=>parseProject(JSON.stringify({...twoRooms,adjacent:{...twoRooms.adjacent,width:0}})))
  assert.throws(()=>parseProject(JSON.stringify({...twoRooms,openings:[{...door,wall:'right'}]})))
  assert.throws(()=>parseProject(JSON.stringify({...twoRooms,adjacent:{...twoRooms.adjacent,openings:[{...door,wall:'left'}]}})))
  assert.throws(()=>parseProject(JSON.stringify({...twoRooms,adjacent:{...twoRooms.adjacent,connection:{...connectingDoor(),width:.4}}})))
  assert.throws(()=>parseProject(JSON.stringify({...twoRooms,adjacent:{...twoRooms.adjacent,furniture:[{...item,x:10}]}})))
})

const {moveConnectingDoor}=await load('adjacentRooms')
test('connecting door movement updates traversal, saved position and undo',()=>{
  const moved=moveConnectingDoor(twoRooms,.7)
  assert.equal(typeof moved,'object')
  const {rooms}=roomViews(moved)
  const wallX=rooms[1].x-moved.adjacent.width/2-WALL_THICKNESS/2
  assert(canStandInLayout(wallX,-.7,moved))
  assert(!canStandInLayout(wallX,0,moved))
  assert(layoutWalkStep(wallX-.8,-.7,1.6,0,moved).x>wallX+.7)
  assert.equal(parseProject(JSON.stringify(moved)).adjacent.connection.offset,.7)
  let state=createHistory(twoRooms)
  state=historyReducer(state,{type:'edit',update:()=>moved})
  state=historyReducer(state,{type:'undo'});assert.equal(state.present.adjacent.connection.offset,0)
  state=historyReducer(state,{type:'redo'});assert.equal(state.present.adjacent.connection.offset,.7)
})
test('connecting door moves reject wall limits and furniture conflicts',()=>{
  assert.equal(typeof moveConnectingDoor(twoRooms,10),'string')
  assert.equal(typeof moveConnectingDoor(twoRooms,NaN),'string')
  const blocked={...twoRooms,adjacent:{...twoRooms.adjacent,furniture:[{...blockingChair,x:-1.1,z:-.6}]}}
  assert.equal(typeof moveConnectingDoor(blocked,.7),'string')
})

test('every rendered door forwards selection and only the selected opening turns blue',async()=>{
  let code=ts.transpileModule(readFileSync(resolve(root,'../scene/OpeningWall.tsx'),'utf8'),{
    compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText
  code=code.replace(/from ['"]([^'"]+)['"]/g,(_,name)=>{
    const target=name.startsWith('../lib/') ? moduleUrl(resolve(root,name.slice(7)+'.ts')) : import.meta.resolve(name)
    return `from '${target}'`
  })
  const {default:OpeningWall}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'))
  const doors=[{...door,id:'a',offset:-1},{...door,id:'b',offset:1},{...connectingDoor()}]
  let selected=null,stopped=false
  const tree=OpeningWall({width:6,height:2.6,thickness:.15,openings:doors,wallColor:'#ffffff',selectedOpeningId:'b',onOpeningSelect:id=>{selected=id}})
  const groups=tree.props.children[1]
  function materials(element){if(!element||typeof element!=='object')return [];const children=[element.props?.children].flat(Infinity);return [...(element.type==='meshStandardMaterial'?[element.props.color]:[]),...children.flatMap(materials)]}
  for(const group of groups){
    group.props.onClick({stopPropagation:()=>{stopped=true}})
    assert.equal(selected,group.key);assert(stopped)
    assert.equal(materials(group).includes('#3b82f6'),group.key==='b')
  }
})

const {moveOpening,wallOffsetAt}=await load('openingDrag')
test('opening drag coordinates preserve grab offsets on every wall and in translated rooms',()=>{
  for(const wall of WALLS){
    const [x,z]=wallPoint(wall,6,4,.73,0)
    assert(Math.abs(wallOffsetAt(wall,6,4,3,x+3,z)-.73)<1e-9)
  }
})
test('door/window movement preserves room ownership and rejects overlap and wall limits',()=>{
  const window={...door,id:'window',kind:'window',sillHeight:.8,height:1,offset:1.5}
  const input={...project,openings:[door,window],furniture:[]}
  assert.equal(typeof moveOpening(input,0,window.id,0),'string')
  assert.equal(typeof moveOpening(input,0,door.id,10),'string')
  const moved=moveOpening(input,0,window.id,2)
  assert.equal(moved.openings[1].offset,2)
  assert.equal(moved.openings[1].sillHeight,.8)
  assert.equal(input.openings[1].offset,1.5)
  const second={...twoRooms,adjacent:{...twoRooms.adjacent,openings:[{...window,offset:0}]}}
  const edited=moveOpening(second,1,window.id,.5)
  assert.equal(edited.adjacent.openings[0].offset,.5)
  assert.deepEqual(edited.openings,second.openings)
  assert.equal(moveOpening(twoRooms,1,'shared-connecting-door',.5).adjacent.connection.offset,.5)
  assert.equal(typeof moveOpening(input,4,door.id,0),'string')
})

test('opening pointer drag selects, previews, commits once, cancels, and restores orbit controls',async()=>{
  const THREE=await import('three')
  const callbacks=new Map(),windowCallbacks=new Map()
  const captured=new Set()
  const canvas={style:{},getBoundingClientRect:()=>({left:0,top:0,right:600,bottom:600,width:600,height:600}),
    addEventListener:(name,fn)=>callbacks.set(name,fn),removeEventListener:name=>callbacks.delete(name),
    setPointerCapture:id=>captured.add(id),hasPointerCapture:id=>captured.has(id),releasePointerCapture:id=>captured.delete(id)}
  const oldWindow=globalThis.window
  globalThis.window={addEventListener:(name,fn)=>windowCallbacks.set(name,fn),removeEventListener:name=>windowCallbacks.delete(name)}
  const camera=new THREE.OrthographicCamera(-3,3,3,-3,.1,100)
  camera.position.set(0,10,0);camera.up.set(0,0,-1);camera.lookAt(0,0,0);camera.updateMatrixWorld()
  const scene=new THREE.Scene(),owner=new THREE.Group(),marker=new THREE.Mesh(new THREE.PlaneGeometry(.9,.22),new THREE.MeshBasicMaterial())
  owner.userData.roomIndex=0;marker.userData.openingId=door.id;marker.rotation.x=-Math.PI/2;marker.position.set(0,.035,-1.575)
  owner.add(marker);scene.add(owner);scene.updateMatrixWorld(true)
  const orbit={enabled:true},state={camera,gl:{domElement:canvas},scene,controls:orbit}
  const hooks={state,cleanup:null}
  globalThis.openingDragTest=hooks
  const data=code=>'data:text/javascript;base64,'+Buffer.from(code).toString('base64')
  const react=data('export const useRef=value=>({current:value});export const useLayoutEffect=fn=>fn();export const useEffect=fn=>{globalThis.openingDragTest.cleanup=fn()}')
  const fiber=data('export const useThree=()=>globalThis.openingDragTest.state')
  let code=ts.transpileModule(readFileSync(resolve(root,'../scene/DraggableOpenings.tsx'),'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText
  code=code.replace(/from ['"]([^'"]+)['"]/g,(_,name)=>`from '${name==='react'?react:name==='@react-three/fiber'?fiber:name.startsWith('../lib/')?moduleUrl(resolve(root,name.slice(7)+'.ts')):import.meta.resolve(name)}'`)
  const {default:Drag}=await import(data(code))
  const input={...project,room:{width:4,length:3,height:2.6},furniture:[],openings:[door]}
  let preview=null,selected=null;const moves=[]
  Drag({project:input,floorPlan:true,enabled:true,snapEnabled:false,gridSize:.25,onSelect:(room,id)=>{selected={room,id}},onMove:(...args)=>moves.push(args),onPreview:p=>{preview=p},onFeedback:()=>{}})
  function pointer(x){const p=new THREE.Vector3(x,.035,-1.575).project(camera);return {pointerId:1,button:0,isPrimary:true,clientX:(p.x+1)*300,clientY:(1-p.y)*300,preventDefault(){},stopImmediatePropagation(){}}}
  try {
    callbacks.get('pointerdown')(pointer(.1));assert.deepEqual(selected,{room:0,id:door.id});assert.equal(orbit.enabled,false)
    callbacks.get('pointermove')(pointer(.6));assert(Math.abs(preview.openings[0].offset-.5)<1e-9)
    callbacks.get('pointerup')(pointer(.6));assert.equal(moves.length,1);assert(Math.abs(moves[0][2]-.5)<1e-9);assert.equal(preview,null);assert(orbit.enabled)
    callbacks.get('pointerdown')(pointer(0));callbacks.get('pointermove')(pointer(.5));windowCallbacks.get('keydown')({key:'Escape',preventDefault(){}})
    assert.equal(moves.length,1);assert.equal(preview,null);assert(orbit.enabled)
    callbacks.get('pointerdown')(pointer(0));callbacks.get('pointerup')(pointer(0));assert.equal(moves.length,1)
    callbacks.get('pointerdown')(pointer(0));callbacks.get('pointermove')(pointer(2.5));assert.equal(preview,null)
    callbacks.get('pointerup')(pointer(2.5));assert.equal(moves.length,1);assert(orbit.enabled)
  } finally {hooks.cleanup();globalThis.window=oldWindow;delete globalThis.openingDragTest;marker.geometry.dispose();marker.material.dispose()}
})

const {transferFurniture}=await load('transferFurniture')
test('transfers preserve identity, kind, rotation and custom sizes in both directions',()=>{
  for(const kind of ['table','chair','diningChair']){
    const source={...item,id:`transfer-${kind}`,kind,rotation:45,...(kind==='table'?{dimensions:{width:1.7,depth:.8,height:.9}}:{})}
    const input={...twoRooms,furniture:[source]}
    const original=JSON.stringify(input)
    const moved=transferFurniture(input,0,source.id)
    assert.equal(typeof moved,'object')
    assert.equal(moved.furniture.length,0)
    const target=moved.adjacent.furniture[0]
    assert.equal(target.id,source.id);assert.equal(target.kind,source.kind);assert.equal(target.rotation,45)
    assert.deepEqual(target.dimensions,source.dimensions)
    const room=selectedRoomProject(moved,1)
    assert(validPlacement(target,room.furniture,room.room.width,room.room.length,room.openings))
    assert.equal(JSON.stringify(input),original)
    assert.deepEqual(parseProject(JSON.stringify(moved)),moved)
    const back=transferFurniture(moved,1,source.id)
    assert.equal(back.adjacent.furniture.length,0)
    assert.equal(back.furniture[0].id,source.id)
  }
})
test('failed transfers do not remove the source or overwrite destination IDs',()=>{
  const input={...twoRooms,furniture:[resized],adjacent:{...twoRooms.adjacent,width:1}}
  const original=JSON.stringify(input)
  assert.equal(typeof transferFurniture(input,0,resized.id),'string')
  assert.equal(JSON.stringify(input),original)
  const duplicateId={...twoRooms,furniture:[item],adjacent:{...twoRooms.adjacent,furniture:[item]}}
  assert.equal(typeof transferFurniture(duplicateId,0,item.id),'string')
  assert.equal(typeof transferFurniture(project,0,item.id),'string')
  assert.equal(typeof transferFurniture(twoRooms,0,'missing'),'string')
})
test('transfer searches around destination furniture and door swings, and undoes as one edit',()=>{
  const source={...item,id:'moving',x:-1.1,z:.1}
  const resident={...item,id:'resident',x:0,z:0}
  const input={...twoRooms,furniture:[source],adjacent:{...twoRooms.adjacent,furniture:[resident]}}
  const moved=transferFurniture(input,0,source.id)
  assert.equal(typeof moved,'object')
  const destination=selectedRoomProject(moved,1),placed=destination.furniture.find(i=>i.id===source.id)
  assert(validPlacement(placed,destination.furniture,3,3,destination.openings))
  assert.deepEqual(destination.furniture[0],resident)
  let history=createHistory(input)
  history=historyReducer(history,{type:'edit',update:()=>moved})
  assert.equal(history.past.length,1)
  history=historyReducer(history,{type:'undo'});assert.deepEqual(history.present,input)
  history=historyReducer(history,{type:'redo'});assert.deepEqual(history.present,moved)
})

for (const kind of ['sofa','bed','wardrobe']) {
  test(`${kind}: add, resize every axis, save/load, duplicate, transfer and undo`,()=>{
    const added=findFreeFurniture(6,6,[],kind,kind,[door])
    assert(added)
    assert(validPlacement(added,[added],6,6,[door]))
    let changed=added
    for(const axis of ['width','depth','height']) {
      const result=numericFurnitureEdit(changed,axis,furnitureDimensions(changed)[axis]+.1,[changed],6,6,[door])
      assert.equal(typeof result,'object')
      changed=result
    }
    const original={...project,openings:[{...door,hingeSide:'left'}],furniture:[added]}
    let history=createHistory(original)
    history=historyReducer(history,{type:'begin'})
    history=historyReducer(history,{type:'edit',update:p=>({...p,furniture:[changed]})})
    history=historyReducer(history,{type:'end'})
    assert.equal(history.past.length,1)
    const edited=history.present
    let saved
    const storage={setItem:(_,text)=>{saved=text},getItem:()=>saved}
    saveProject(storage,edited)
    assert.deepEqual(loadProject(storage),edited)
    history=historyReducer(history,{type:'undo'})
    assert.deepEqual(history.present,original)
    history=historyReducer(history,{type:'redo'})
    assert.deepEqual(history.present,edited)
    const copy=findDuplicatePosition(6,6,[changed],changed,'copy',[door])
    assert(copy)
    assert.deepEqual(copy.dimensions,changed.dimensions)
    assert(validPlacement(copy,[changed,copy],6,6,[door]))
    const layout={...twoRooms,room:project.room,furniture:[changed],adjacent:{...twoRooms.adjacent,width:6}}
    const moved=transferFurniture(layout,0,changed.id)
    assert.equal(typeof moved,'object')
    assert.deepEqual(moved.adjacent.furniture[0].dimensions,changed.dimensions)
    assert.deepEqual(parseProject(JSON.stringify(moved)),moved)
    const back=transferFurniture(moved,1,changed.id)
    assert.equal(typeof back,'object')
    assert.equal(back.adjacent.furniture.length,0)
  })
  test(`${kind}: resized footprint rejects furniture, walls and door swings`,()=>{
    const base={id:kind,kind,x:0,z:0,rotation:0}
    const size=furnitureDimensions(base)
    const resident={...item,id:'resident',kind:'chair',x:size.width/2+.3,z:0}
    assert(validPlacement(base,[base,resident],6,6))
    assert.equal(typeof numericFurnitureEdit(base,'width',size.width+.2,[base,resident],6,6),'string')
    const edge={...base,x:3-size.width/2}
    assert(validPlacement(edge,[edge],6,6))
    assert.equal(typeof numericFurnitureEdit(edge,'width',size.width+.2,[edge],6,6),'string')
    const rotated={...base,rotation:90,z:3-size.width/2}
    assert.equal(typeof numericFurnitureEdit(rotated,'width',size.width+.2,[rotated],6,6),'string')
    const blocking={...base,z:-3+size.depth/2}
    assert(!validPlacement(blocking,[blocking],6,6,[door]))
    assert.equal(typeof numericFurnitureEdit(blocking,'height',size.height+.1,[blocking],6,6,[door]),'string')
    assert.equal(findFreeFurniture(.4,.4,[],'small',kind),null)
    assert.throws(()=>parseProject(JSON.stringify({...project,furniture:[{...base,dimensions:{...size,width:99}}]})))
  })
}

test('save validation rejects unknown and inherited catalogue names',()=>{
  for(const kind of ['unknown','toString','constructor','__proto__']) {
    assert.throws(()=>parseProject(JSON.stringify({...project,furniture:[{...item,kind}]})))
  }
})

const {recolourFurniture}=await load('furniture')
test('individual colours save in both rooms, duplicate and transfer without changing other items',()=>{
  for(const kind of ['table','chair','sofa','bed','wardrobe']) {
    const source={...item,kind,id:'coloured'}
    const coloured=recolourFurniture(source,'#AB12CD')
    assert.equal(coloured.colour,'#ab12cd')
    assert.equal(source.colour,undefined)
    const layout={...twoRooms,room:project.room,furniture:[coloured],adjacent:{...twoRooms.adjacent,width:6,furniture:[{...item,id:'other'}]}}
    let saved
    const storage={setItem:(_,text)=>{saved=text},getItem:()=>saved}
    saveProject(storage,layout)
    assert.deepEqual(loadProject(storage),layout)
    const copy=findDuplicatePosition(6,6,[coloured],coloured,'copy')
    assert(copy);assert.equal(copy.colour,coloured.colour)
    const moved=transferFurniture(layout,0,coloured.id)
    assert.equal(typeof moved,'object')
    assert.equal(moved.adjacent.furniture.find(i=>i.id===coloured.id).colour,coloured.colour)
    assert.equal(moved.adjacent.furniture[0].colour,undefined)
    assert.deepEqual(parseProject(JSON.stringify(moved)),moved)
    assert.equal(recolourFurniture(coloured,undefined).colour,undefined)
  }
})
test('picker updates form one undo step, reset is undoable, and legacy colours stay absent',()=>{
  let history=createHistory(project)
  history=historyReducer(history,{type:'begin'})
  for(const colour of ['#123456','#234567','#345678']) {
    history=historyReducer(history,{type:'edit',update:p=>({...p,furniture:p.furniture.map(i=>recolourFurniture(i,colour))})})
  }
  history=historyReducer(history,{type:'end'})
  assert.equal(history.past.length,1)
  const coloured=history.present
  history=historyReducer(history,{type:'undo'});assert.deepEqual(history.present,project)
  history=historyReducer(history,{type:'redo'});assert.deepEqual(history.present,coloured)
  history=historyReducer(history,{type:'edit',update:p=>({...p,furniture:p.furniture.map(i=>recolourFurniture(i,undefined))})})
  assert.deepEqual(history.present,project)
  history=historyReducer(history,{type:'undo'});assert.deepEqual(history.present,coloured)
  assert.equal(parseProject(JSON.stringify(project)).furniture[0].colour,undefined)
})
test('invalid colours are rejected and leather chair textures cannot be overridden',()=>{
  for(const colour of ['red','#fff','#12345678','url(x)',null,123]) {
    assert.throws(()=>parseProject(JSON.stringify({...project,furniture:[{...item,colour}]})),/colour/)
    assert.equal(recolourFurniture(item,colour),item)
  }
  const leather={...item,kind:'diningChair'}
  assert.equal(recolourFurniture(leather,'#123456'),leather)
  assert.throws(()=>parseProject(JSON.stringify({...project,furniture:[{...leather,colour:'#123456'}]})),/colour/)
})
test('generated models tint main surfaces while keeping support materials and drag transparency',async()=>{
  function materials(element) {
    if(!element || typeof element!=='object')return []
    return [...(element.type==='meshStandardMaterial'?[element.props]:[]),...[element.props?.children].flat(Infinity).flatMap(materials)]
  }
  for(const name of ['Table','Chair','HouseholdFurniture']) {
    let code=ts.transpileModule(readFileSync(resolve(root,`../scene/${name}.tsx`),'utf8'),{
      compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText
    code=code.replace(/from ['"]([^'"]+)['"]/g,(_,dep)=>`from '${import.meta.resolve(dep)}'`)
    const {default:Model}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'))
    for(const kind of name==='HouseholdFurniture'?['sofa','bed','wardrobe']:[name.toLowerCase()]) {
      const props={kind,width:2,depth:1,height:1}
      const normal=materials(Model(props))
      const tinted=materials(Model({...props,colour:'#abcdef',opacity:.5}))
      assert(tinted.some(m=>m.color==='#abcdef'))
      assert(tinted.some((m,i)=>m.color===normal[i].color),'support materials stay unchanged')
      assert(tinted.every(m=>m.opacity===.5 && m.transparent && !m.depthWrite))
    }
  }
})

test('leaving walkthrough clears lock errors and ignores late permission failures',async()=>{
  const hooks={states:[],refs:[],stateIndex:0,refIndex:0,effectIndex:0,mounted:false,cleanup:null}
  globalThis.walkthroughTestHooks=hooks
  const listeners=new Map()
  const previousDocument=globalThis.document,previousWindow=globalThis.window
  const events={addEventListener:(name,fn)=>listeners.set(name,fn),removeEventListener:name=>listeners.delete(name)}
  globalThis.document={...events,pointerLockElement:null}
  globalThis.window=events
  let rejectLock
  const {Vector3,Quaternion}=await import('three')
  const camera={position:new Vector3(8,10,8),quaternion:new Quaternion()}
  const gl={domElement:{requestPointerLock:()=>new Promise((_,reject)=>{rejectLock=reject})}}
  hooks.scene={camera,gl}
  const react='data:text/javascript;base64,'+Buffer.from(`
    const h=globalThis.walkthroughTestHooks;
    export function useState(initial){const i=h.stateIndex++;if(!(i in h.states))h.states[i]=initial;return [h.states[i],v=>{h.states[i]=v}]}
    export function useRef(initial){const i=h.refIndex++;return h.refs[i]??=( {current:initial} )}
    export function useEffect(fn){const i=h.effectIndex++;if(i===0){if(!h.mounted)h.cleanup=fn()}else fn()}
    export function useImperativeHandle(ref,fn){ref.current=fn()}
  `).toString('base64')
  const fiber='data:text/javascript;base64,'+Buffer.from('export const useThree=()=>globalThis.walkthroughTestHooks.scene;export const useFrame=()=>{}').toString('base64')
  let code=ts.transpileModule(readFileSync(resolve(root,'../scene/Walkthrough.tsx'),'utf8'),{
    compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText
  code=code.replace(/from ['"]([^'"]+)['"]/g,(_,name)=>`from '${name==='react'?react:name==='@react-three/fiber'?fiber:name.startsWith('../lib/')?moduleUrl(resolve(root,name.slice(7)+'.ts')):import.meta.resolve(name)}'`)
  try {
    const {default:Walkthrough}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'))
    const actions={current:null};let status
    function render(){hooks.stateIndex=0;hooks.refIndex=0;hooks.effectIndex=0;Walkthrough({layoutProject:project,activeRoomIndex:0,actions,onStatus:s=>{status=s},width:6,length:6,height:2.6,furniture:project.furniture,onActive:()=>{}});hooks.mounted=true}
    render();actions.current.enter();render()
    listeners.get('pointerlockerror')();render();assert.match(status.message,/blocked/)
    actions.current.exit();render()
    assert.deepEqual(status,{active:false,locked:false,message:''})
    assert.deepEqual(camera.position,new Vector3(8,10,8))
    rejectLock(new Error('Late rejection'));await Promise.resolve();render()
    assert.equal(status.message,'')
    listeners.get('pointerlockerror')();render();assert.equal(status.message,'')
  } finally {
    hooks.cleanup?.()
    globalThis.document=previousDocument;globalThis.window=previousWindow
    delete globalThis.walkthroughTestHooks
  }
})

const {translateFurniture}=await load('groupMove')
test('group translation checks final footprints and preserves arrangement and item data',()=>{
  const a={...item,id:'a',x:-.6,colour:'#123456'}
  const b={...item,id:'b',x:.6,dimensions:{width:1.2,depth:.8,height:.9}}
  const input=[a,b],before=JSON.stringify(input)
  const moved=translateFurniture(input,['a','b'],.6,.5,6,6)
  assert(moved)
  assert.equal(moved[1].x-moved[0].x,1.2)
  assert.equal(moved[0].z,.5)
  assert.equal(moved[0].colour,a.colour)
  assert.deepEqual(moved[1].dimensions,b.dimensions)
  assert.equal(JSON.stringify(input),before)
  assert.equal(translateFurniture(input,['a'],.6,.5,6,6),null)
})
test('one blocked group member rejects the entire move including rotated walls and door swings',()=>{
  const input=[{...item,id:'a',x:-1.2},{...item,id:'b',x:.5,rotation:45}]
  const before=JSON.stringify(input)
  assert.equal(translateFurniture(input,['a','b'],1,0,4,4),null)
  const resident={...item,id:'resident',x:.5,z:1.5}
  assert.equal(translateFurniture([...input,resident],['a','b'],0,.7,6,6),null)
  assert.equal(translateFurniture(input,['a','b'],0,-1.3,4,4,[door]),null)
  for(const ids of [[],['missing'],['a','missing']])assert.equal(translateFurniture(input,ids,0,0,6,6),null)
  assert.equal(translateFurniture(input,['a','b'],NaN,0,6,6),null)
  assert.equal(JSON.stringify(input),before)
})
test('group move in room two saves both rooms and undoes and redoes as one edit',()=>{
  const input={...twoRooms,room:project.room,furniture:[item],adjacent:{...twoRooms.adjacent,width:6,furniture:[{...item,id:'a',x:0},{...item,id:'b',x:1.5}]}}
  const room=selectedRoomProject(input,1)
  const moved=translateFurniture(room.furniture,['a','b'],0,1,6,6,room.openings)
  assert(moved)
  const next=updateRoomProject(input,1,p=>({...p,furniture:moved}))
  assert.deepEqual(next.furniture,input.furniture)
  let history=createHistory(input)
  history=historyReducer(history,{type:'edit',update:()=>next})
  assert.equal(history.past.length,1)
  let saved
  const storage={setItem:(_,text)=>{saved=text},getItem:()=>saved}
  saveProject(storage,next);assert.deepEqual(loadProject(storage),next)
  history=historyReducer(history,{type:'undo'});assert.deepEqual(history.present,input)
  history=historyReducer(history,{type:'redo'});assert.deepEqual(history.present,next)
})

const {roomName,normaliseRoomName,parseRoomName,roomAreaLabel}=await load('roomNames')
test('room names round-trip independently and legacy rooms keep distinct defaults',()=>{
  assert.equal(roomName(twoRooms,0),'Room 1');assert.equal(roomName(twoRooms,1),'Room 2')
  const named={...twoRooms,room:{...twoRooms.room,name:'Living room'},adjacent:{...twoRooms.adjacent,name:'Bedroom'}}
  let saved
  const storage={setItem:(_,text)=>{saved=text},getItem:()=>saved}
  saveProject(storage,named);assert.deepEqual(loadProject(storage),named)
  assert.equal(selectedRoomProject(named,1).room.name,'Bedroom')
  assert.deepEqual(roomViews(named).rooms.map(r=>r.room.name),['Living room','Bedroom'])
  const partlyNamed={...twoRooms,room:{...twoRooms.room,name:'Living room'}}
  assert.equal(selectedRoomProject(partlyNamed,1).room.name,undefined)
  assert.equal(roomName(partlyNamed,1),'Room 2')
})
test('renaming room two is one undo step and preserves room one and furniture',()=>{
  const renamed=updateRoomProject(twoRooms,1,p=>({...p,room:{...p.room,name:'Study'}}))
  assert.equal(renamed.adjacent.name,'Study')
  assert.deepEqual(renamed.room,twoRooms.room)
  assert.deepEqual(renamed.adjacent.furniture,twoRooms.adjacent.furniture)
  let history=createHistory(twoRooms)
  history=historyReducer(history,{type:'edit',update:()=>renamed})
  assert.equal(history.past.length,1)
  history=historyReducer(history,{type:'undo'});assert.deepEqual(history.present,twoRooms)
  history=historyReducer(history,{type:'redo'});assert.deepEqual(history.present,renamed)
  assert.deepEqual(parseProject(JSON.stringify(renamed)),renamed)
})
test('room names validate imports, trim drafts, fall back for blanks, and areas reflect dimensions',()=>{
  assert.equal(normaliseRoomName('  Bedroom  ',1),'Bedroom')
  assert.equal(normaliseRoomName('   ',1),'Room 2')
  assert.equal(normaliseRoomName('x'.repeat(80),0).length,40)
  assert.equal(parseRoomName('  客厅  '),'客厅')
  for(const name of [123,null,{},'x'.repeat(41)]){
    assert.throws(()=>parseProject(JSON.stringify({...project,room:{...project.room,name}})),/room name/)
    assert.throws(()=>parseProject(JSON.stringify({...twoRooms,adjacent:{...twoRooms.adjacent,name}})),/room name/)
  }
  assert.equal(roomAreaLabel(4,3),'12.0 m²')
  assert.equal(roomAreaLabel(4.5,3),'13.5 m²')
})

const {emptyRuler,rulerDistance,rulerStep}=await load('ruler')
test('ruler previews, completes, freezes and restarts without changing the design',()=>{
  const before=JSON.stringify(project)
  const start={x:-2,z:1},end={x:1,z:5}
  let state=rulerStep(emptyRuler,{type:'click',point:start})
  state=rulerStep(state,{type:'hover',point:end})
  assert.equal(state.end,null);assert.equal(rulerDistance(state.start,state.hover),5)
  state=rulerStep(state,{type:'click',point:end})
  assert.equal(state.hover,null);assert.equal(rulerDistance(state.start,state.end),5)
  assert.equal(rulerStep(state,{type:'hover',point:{x:99,z:99}}),state)
  const next=rulerStep(state,{type:'click',point:{x:0,z:0}})
  assert.deepEqual(next,{start:{x:0,z:0},end:null,hover:null})
  assert.deepEqual(rulerStep(next,{type:'clear'}),emptyRuler)
  assert.deepEqual(emptyRuler,{start:null,end:null,hover:null})
  assert.equal(JSON.stringify(project),before)
})
test('ruler handles zero distance, translated coordinates, and invalid points',()=>{
  assert.equal(rulerDistance({x:1,z:1},{x:1,z:1}),0)
  assert.equal(rulerDistance({x:5,z:-4},{x:8,z:0}),5)
  assert.equal(rulerStep(emptyRuler,{type:'click',point:{x:NaN,z:0}}),emptyRuler)
  assert.equal(rulerStep(emptyRuler,{type:'hover',point:{x:0,z:0}}),emptyRuler)
  const state=rulerStep(emptyRuler,{type:'click',point:{x:0,z:0}})
  assert.equal(rulerStep(state,{type:'click',point:{x:0,z:Infinity}}),state)
})

const {attachRoom,layoutError,layoutPositions,asLayout,withLayout,removeLayoutRoom,editConnection,roomOpenings,sharedInterval}=await load('multiRooms')
const emptyLayoutBase={...project,room:{width:4,length:3,height:2.6},furniture:[]}
function attach(p,index=0,wall='right',width=4,length=3,shift=0,id=`room-${(p.layout?.rooms.length??1)+1}`){
  const next=attachRoom(p,index,wall,width,length,shift,id)
  assert.equal(typeof next,'object',String(next))
  return next
}

test('four-wall attachment shares one wall and transforms door positions on both sides',()=>{
  for(const wall of ['left','right','front','back']){
    const p=attach(emptyLayoutBase,0,wall,3,2,.25)
    const views=roomViews(p),c=p.layout.connections[0]
    assert.equal(views.rooms.length,2)
    assert.equal(layoutError(p),null)
    const parent=views.rooms[0],child=views.rooms[1]
    const [px,pz]=wallPoint(wall,parent.room.width,parent.room.length,c.offset,0)
    const door=child.openings[0]
    const [cx,cz]=wallPoint(door.wall,child.room.width,child.room.length,door.offset,0)
    assert(Math.abs(parent.x+px-child.x-cx)<1e-8)
    assert(Math.abs(parent.z+pz-child.z-cz)<1e-8)
    assert(parent.openings[0].passage)
    assert(!door.passage)
  }
})

test('branching layouts support independent sizes, names, finishes, colours and leather furniture',()=>{
  let p=attach(emptyLayoutBase)
  p=attach(p,0,'back',2,4,0,'study')
  p=attach(p,1,'right',3,5,0,'bedroom')
  p=updateRoomProject(p,2,r=>({...r,room:{...r.room,name:'Study'},finishes:{...r.finishes,wallColor:'#abcdef'},furniture:[{...item,colour:'#123456'}]}))
  assert.equal(roomViews(p).rooms.length,4)
  assert.equal(roomName(p,2),'Study')
  assert.equal(selectedRoomProject(p,2).room.length,4)
  assert.equal(selectedRoomProject(p,0).room.length,3)
  assert.equal(selectedRoomProject(p,2).furniture[0].colour,'#123456')
  assert.equal(layoutError(p),null)
  const parsed=parseProject(JSON.stringify(p))
  assert.deepEqual(JSON.parse(JSON.stringify(parsed)),JSON.parse(JSON.stringify(p)))
  const moved=transferFurniture(p,2,item.id,3)
  assert.equal(typeof moved,'object')
  assert.equal(selectedRoomProject(moved,2).furniture.length,0)
  assert.equal(selectedRoomProject(moved,3).furniture[0].colour,'#123456')
})

test('partial shared walls reserve only the joined section and reject collisions and insufficient overlap',()=>{
  const base={...emptyLayoutBase,room:{width:6,length:6,height:2.6},openings:[{id:'outer-window',kind:'window',wall:'right',offset:-2,width:.8,height:1,sillHeight:.9}]}
  const p=attach(base,0,'right',3,2,1,'small')
  assert.deepEqual(sharedInterval(p.layout,p.layout.connections[0]),{low:0,high:2})
  assert.match(attachRoom(base,0,'right',3,2,-2,'blocked'),/openings/)
  assert.match(attachRoom(p,0,'right',3,2,1,'overlap'),/overlap|openings/)
  assert.match(attachRoom(p,0,'back',3,2,10,'detached'),/connecting door|inside the wall/)
  assert.match(attachRoom(p,0,'left',0,2,0,'tiny'),/sizes/)
})

test('resizing reflows descendants and rejects room overlaps or a doorway outside the shared section',()=>{
  let p=attach(emptyLayoutBase,0,'right',4,5)
  p=attach(p,1,'back',3,3,-1,'third')
  const resized=updateRoomProject(p,0,r=>({...r,room:{...r.room,width:6,length:4}}))
  assert.equal(layoutError(resized),null)
  const rooms=layoutPositions(resized.layout).rooms
  assert(Math.abs(rooms[1].x-rooms[0].x-5.15)<1e-8)
  const tooNarrow=updateRoomProject(p,1,r=>({...r,room:{...r.room,length:1}}))
  assert.match(layoutError(tooNarrow),/inside the wall|shared wall/)
  const colliding=updateRoomProject(p,0,r=>({...r,room:{...r.room,length:10}}))
  // Growing along an unrelated branch must not silently intersect its walls.
  assert.equal(typeof layoutError(colliding),'string')
})

test('connection position and hinge edits are shared, preserve other doors and reject blocked furniture',()=>{
  const p=attach(attach(emptyLayoutBase),1,'right',4,3,0,'third'),id=p.layout.connections[0].id
  const moved=editConnection(p,1,id,{offset:.3,hingeSide:'right'})
  assert.equal(typeof moved,'object')
  assert.equal(roomOpenings(moved.layout,moved.layout.rooms[0].id)[0].offset,-.3)
  assert.equal(roomOpenings(moved.layout,moved.layout.rooms[1].id)[0].offset,.3)
  assert.equal(moved.layout.connections[0].hingeSide,'right')
  assert.deepEqual(moved.layout.connections[1],p.layout.connections[1])
  assert.equal(typeof editConnection(p,1,id,{offset:5}),'string')
  const obstructed=updateRoomProject(p,1,r=>({...r,furniture:[{id:'block',kind:'chair',x:-1.6,z:.65,rotation:0}]}))
  assert.equal(typeof layoutError(obstructed),'string')
})

test('multiple-room save files, browser backups and Undo/Redo retain the complete graph',async()=>{
  const p=attach(attach(emptyLayoutBase),1,'front',3,4,0,'third')
  const {parseDesignFile,writeDesignFile}=await load('designFiles')
  let fileText
  await writeDesignFile({createWritable:async()=>({write:async text=>{fileText=text},close:async()=>{}})},{name:'Three rooms',project:p})
  assert.deepEqual(JSON.parse(JSON.stringify(parseDesignFile(fileText,'test.json').project)),JSON.parse(JSON.stringify(p)))
  let text
  const storage={setItem:(_,v)=>{text=v},getItem:()=>text}
  saveProject(storage,p)
  assert.equal(loadProject(storage).layout.rooms.length,3)
  let history=createHistory(emptyLayoutBase)
  history=historyReducer(history,{type:'edit',update:()=>p})
  assert.equal(history.past.length,1)
  history=historyReducer(history,{type:'undo'})
  assert.equal(history.present.layout,undefined)
  history=historyReducer(history,{type:'redo'})
  assert.deepEqual(history.present,p)
  assert.equal(typeof removeLayoutRoom(p,1),'string')
  const removed=removeLayoutRoom(p,2)
  assert.equal(removed.layout.rooms.length,2)
  assert.equal(removed.layout.connections.length,1)
  history=historyReducer(history,{type:'edit',update:()=>removed})
  history=historyReducer(history,{type:'undo'})
  assert.deepEqual(history.present,p)
})

test('legacy two-room migration preserves its door, furniture and finishes when a third room is attached',()=>{
  const migrated=attach(twoRooms,1,'right',4,3,0,'third')
  assert.equal(migrated.adjacent,undefined)
  assert.equal(migrated.version,11)
  assert.equal(migrated.layout.connections[0].id,'shared-connecting-door')
  assert.equal(migrated.layout.connections[0].offset,-twoRooms.adjacent.connection.offset)
  assert.deepEqual(migrated.layout.rooms[1].furniture,twoRooms.adjacent.furniture)
  assert.deepEqual(migrated.layout.rooms[0].finishes,twoRooms.finishes)
  assert.equal(parseProject(JSON.stringify(twoRooms)).version,10)
  assert.deepEqual(asLayout(migrated),migrated.layout)
})

test('malformed layouts reject cycles, missing connections, duplicate identities and invalid doorway data',()=>{
  const p=attach(attach(emptyLayoutBase),1,'right',4,3,0,'third')
  for(const mutate of [
    q=>q.layout.connections.pop(),
    q=>q.layout.rooms[1].id=q.layout.rooms[0].id,
    q=>q.layout.connections[0].parent='missing',
    q=>q.layout.connections[0].parent='third',
    q=>q.layout.connections[0].wall='ceiling',
    q=>q.layout.connections[0].offset=20,
    q=>q.layout.connections[0].width=.1,
    q=>q.layout.connections[0]=null,
    q=>q.layout.rooms[1].furniture=[{...item,x:20}],
    q=>q.layout.rooms[1].openings=[{...roomOpenings(q.layout,q.layout.rooms[1].id)[0]}],
  ]){
    const copy=structuredClone(p);mutate(copy)
    assert.throws(()=>parseProject(JSON.stringify(copy)))
  }
  assert.equal(layoutError(withLayout(p,p.layout)),null)
})

test('walkthrough crosses all four connecting doors and blocks solid walls, panels and empty layout gaps',()=>{
  for(const wall of ['left','right','front','back']){
    const p=attach(emptyLayoutBase,0,wall,4,3,0)
    const views=roomViews(p),r=views.rooms[0],d=r.openings[0]
    const t=wallTransform(wall,r.room.width,r.room.length)
    const centre={x:r.x+t.x+d.offset*Math.cos(t.rotation),z:r.z+t.z-d.offset*Math.sin(t.rotation)}
    assert(canStandInLayout(centre.x,centre.z,p),wall)
    for(const direction of [-1,1]){
      const result=layoutWalkStep(centre.x,centre.z,direction*Math.sin(t.rotation)*.8,direction*Math.cos(t.rotation)*.8,p)
      assert(Math.hypot(result.x-centre.x,result.z-centre.z)>.79,wall)
    }
    assert(!canStandInLayout(centre.x+Math.cos(t.rotation),centre.z-Math.sin(t.rotation),p))
    const child=views.rooms[1],door=child.openings[0]
    const [panelX,panelZ]=wallPoint(door.wall,child.room.width,child.room.length,door.offset+doorHinge(door).pivotX,.45)
    assert(!canStandInLayout(child.x+panelX,child.z+panelZ,p))
  }
  const p=attach(attach(emptyLayoutBase),1,'back',3,3,0,'third'),rooms=roomViews(p).rooms
  assert(!canStandInLayout(rooms[0].x,rooms[2].z,p))
  assert(!canStandInLayout(NaN,0,p))
})

test('opening drags subtract both room coordinates in a translated layout',()=>{
  for(const wall of ['left','right','front','back']){
    const [x,z]=wallPoint(wall,4,3,.35,0)
    assert(Math.abs(wallOffsetAt(wall,4,3,8,x+8,z-7,-7)-.35)<1e-9)
  }
})

test('unconnected parallel walls leave enough space for both wall thicknesses',()=>{
  const base={...emptyLayoutBase,room:{width:8,length:6,height:2.6}}
  const first=attach(base,0,'back',2,3,-2,'left-branch')
  assert.equal(typeof attachRoom(first,0,'back',2,3,.2,'near-branch'),'string')
  assert.equal(typeof attachRoom(first,0,'back',2,3,.3,'clear-branch'),'object')
})

test('saved exterior doors cannot impersonate derived connecting passages',()=>{
  const door={id:'fake',kind:'door',wall:'back',offset:0,width:1,height:2.1,sillHeight:0,passage:true}
  assert.throws(()=>parseProject(JSON.stringify({...emptyLayoutBase,openings:[door]})))
})
