import { attachRoom, removeLayoutRoom, layoutError, isConnection, editConnection } from './lib/multiRooms'
import RoomNameInput from './components/RoomNameInput'
import { roomName } from './lib/roomNames'
import { translateFurniture } from './lib/groupMove'
import { transferFurniture } from './lib/transferFurniture'
import { moveOpening } from './lib/openingDrag'
import { roomViews, selectedRoomProject, updateRoomProject, CONNECTION_ID } from './lib/adjacentRooms'
import { WALLS, wallSpan } from './lib/walls'
import type { Wall } from './lib/walls'
import { blocksDoor, hasBlockedDoor } from './lib/doorClearance'
import type { ImageExportActions } from './scene/ImageExporter'
import { downloadPng } from './lib/imageExport'
import FurnitureSlider from './components/FurnitureSlider'
import { numericFurnitureEdit } from './lib/numericEdit'
import type { FurnitureField } from './lib/numericEdit'
import { wallMeasurements, formatClearance } from './lib/measurements'
import type { WalkthroughActions, WalkthroughStatus } from './scene/Walkthrough'
import FurnitureCatalogue from './components/FurnitureCatalogue'
import { defaultLighting } from './lib/lighting'
import { createHistory, historyReducer } from './lib/history'
import { validPlacement } from './lib/placement'
import { useState, useRef, useMemo, useCallback, useReducer, useEffect } from 'react'
import RoomScene from './scene/RoomScene'
import { furnitureBounds, clampPosition } from './lib/furnitureBounds'
import type { Project } from './lib/projectStorage'
import DesignManager from './components/DesignManager'
import { overlaps, hasOverlaps, findFreeFurniture, findDuplicatePosition } from './lib/collision'
import { furnitureCatalogue, furnitureDimensions, dimensionLimits, validDimensions, furnitureColours, recolourFurniture } from './lib/furniture'
import type { FurnitureKind, FurnitureItem, FurnitureDimensions } from './lib/furniture'
import { openingError } from './lib/openings'
import type { Opening } from './lib/openings'
import { themes, defaultFinishes } from './lib/finishes'
import type { Finishes } from './lib/finishes'
import './App.css'

const initialFurniture: FurnitureItem[] = [{ id: 'table-1', kind: 'table', x: 0, z: 0, rotation: 0 }]

const initialProject: Project = {
  version: 10, lighting:{...defaultLighting}, room: {width:4,length:3,height:2.6}, furniture:initialFurniture,
  openings:[], finishes:{...defaultFinishes},
}

function App() {
  const [history, dispatch] = useReducer(historyReducer, initialProject, createHistory)
  const [openingSelection,setOpeningSelection] = useState<{roomIndex:number;id:string}|null>(null)
  const openingPanel = useRef<HTMLDetailsElement>(null)
  const [roomIndex,setRoomIndex] = useState(0)
  const allRooms=useMemo(()=>roomViews(history.present).rooms,[history.present])
  const activeRoomIndex=Math.min(roomIndex,allRooms.length-1)
  const [attachWall,setAttachWall]=useState<Wall>('right')
  const [newWidth,setNewWidth]=useState(4)
  const [newLength,setNewLength]=useState(3)
  const [attachShift,setAttachShift]=useState(0)
  const [transferTarget,setTransferTarget]=useState(0)
  const destination=allRooms[transferTarget]&&transferTarget!==activeRoomIndex?transferTarget:allRooms.find(r=>r.index!==activeRoomIndex)?.index??0
  const layoutProject=history.present
  const currentProject = useMemo(()=>selectedRoomProject(layoutProject,activeRoomIndex),[layoutProject,activeRoomIndex])
  const {finishes, furniture, openings, lighting} = currentProject
  const {width:roomWidth,length:roomLength,height:roomHeight} = currentProject.room
  const edit = useCallback((update: (project: Project) => Project) => dispatch({type:'edit',update:project=>updateRoomProject(project,activeRoomIndex,update)}), [activeRoomIndex])
  const setFurniture = useCallback((update: (items: FurnitureItem[]) => FurnitureItem[]) => {
    edit(project => ({...project,furniture:update(project.furniture)}))
  },[edit])
  function setFinishes(update: Finishes | ((previous: Finishes) => Finishes)) {
    edit(project => ({...project,finishes:typeof update === 'function' ? update(project.finishes) : update}))
  }
  function setRoomHeight(height: number) {
    edit(project => ({...project,room:{...project.room,height}}))
  }
  function setOpenings(next: Opening[]) { edit(project => ({...project,openings:next})) }
  const beginControl = (target: EventTarget) => {
    if (target instanceof HTMLInputElement && (target.type === 'range' || target.type === 'color')) dispatch({type:'begin'})
  }
  const endControl = () => dispatch({type:'end'})
  useEffect(() => {
    const end = (event: Event) => {
      if (event.type === 'pointerup' && document.activeElement instanceof HTMLInputElement && document.activeElement.type === 'color') return
      dispatch({type:'end'})
    }
    const key = (event: KeyboardEvent) => {
      const target=event.target
      if (target instanceof HTMLElement && (target.isContentEditable || target.closest('input,textarea,select'))) return
      if ((event.metaKey || event.ctrlKey) && !event.altKey && (event.key.toLowerCase()==='z' || event.key.toLowerCase()==='y')) {
        event.preventDefault()
        dispatch({type:event.shiftKey || event.key.toLowerCase()==='y' ? 'redo' : 'undo'})
      }
    }
    window.addEventListener('pointerup',end)
    window.addEventListener('pointercancel',end)
    window.addEventListener('blur',end)
    window.addEventListener('keydown',key)
    return () => {
      window.removeEventListener('pointerup',end)
      window.removeEventListener('pointercancel',end)
      window.removeEventListener('blur',end)
      window.removeEventListener('keydown',key)
    }
  }, [])
  const activeTheme = Object.entries(themes).find(([, theme]) =>
    theme.finishes.wallColor === finishes.wallColor
    && theme.finishes.floorColor === finishes.floorColor
    && theme.finishes.floorRoughness === finishes.floorRoughness)?.[0]
  const [openingWall,setOpeningWall] = useState<Wall>('back')
  const [openingMessage, setOpeningMessage] = useState('')
  const imageExporter = useRef<ImageExportActions>(null)
  const [exporting,setExporting] = useState(false)
  const [exportMessage,setExportMessage] = useState('')
  const walkthrough = useRef<WalkthroughActions>(null)
  const [snapEnabled,setSnapEnabled] = useState(false)
  const [gridSize,setGridSize] = useState(0.25)
  const [floorPlan,setFloorPlan] = useState(false)
  const [measuring,setMeasuring] = useState(false)
  const exitMeasuring=useCallback(()=>setMeasuring(false),[])
  const [walking,setWalking] = useState(false)
  const [walkStatus,setWalkStatus] = useState<WalkthroughStatus>({active:false,locked:false,message:''})
  const [cutaway, setCutaway] = useState(true)
  const [selection, setSelection] = useState<string[]>(['table-1'])
  const selectedIds = useMemo(()=>selection.filter(id=>furniture.some(item=>item.id===id)),[selection,furniture])
  const selectedId = selectedIds.length===1 ? selectedIds[0] : null
  const setSelectedId = useCallback((id:string|null)=>setSelection(id ? [id] : []),[])
  const selectedItem = furniture.find((item) => item.id === selectedId)
  const [placementMessage, setPlacementMessage] = useState('')
  const [storageMessage, setStorageMessage] = useState('')
  const bounds = furnitureBounds(roomWidth, roomLength, selectedItem?.rotation ?? 0, selectedItem?.kind ?? 'table', selectedItem ? furnitureDimensions(selectedItem) : undefined)
  // Keep the room slider on its half-metre steps while fitting the table.
  const minRoomWidth = Math.max(1, Math.ceil((Math.max(0, ...furniture.map((item) => furnitureBounds(roomWidth, roomLength, item.rotation, item.kind, furnitureDimensions(item)).spanX)) - 1e-9) / 0.5) * 0.5)
  const minRoomLength = Math.max(1, Math.ceil((Math.max(0, ...furniture.map((item) => furnitureBounds(roomWidth, roomLength, item.rotation, item.kind, furnitureDimensions(item)).spanZ)) - 1e-9) / 0.5) * 0.5)
  const maxRoomWidth = 10
  const widthStep = 0.5
  const floorArea = roomWidth * roomLength
  const currentRoomName=roomName(layoutProject,activeRoomIndex)

  function updateLayout(width: number, length: number) {
    const error = openingError(openings, width, roomHeight, length)
    if (error) { setPlacementMessage(error); return }
    const limits = furniture.map((item) => furnitureBounds(width, length, item.rotation, item.kind, furnitureDimensions(item)))
    if (limits.some((limit) => !limit.fits)) {
      setPlacementMessage('Enlarge the room so every item can fit.')
      return
    }
    const proposed = furniture.map((item, index) => ({
      ...item,
      x: clampPosition(item.x, limits[index].maxX),
      z: clampPosition(item.z, limits[index].maxZ),
    }))
    if (hasOverlaps(proposed)) {
      setPlacementMessage('That room size would push furniture together. Move the furniture first.')
      return
    }
    if (hasBlockedDoor(proposed,openings,length,width)) {setPlacementMessage('That room size would block the door.');return}
    const next=updateRoomProject(layoutProject,activeRoomIndex,project => ({...project,room:{...project.room,width,length},furniture:proposed}))
    const layoutIssue=layoutError(next)
    if(layoutIssue){setPlacementMessage(layoutIssue);return}
    dispatch({type:'edit',update:()=>next})
    setPlacementMessage('')
  }

  const moveFurniture = useCallback((ids: string[], dx: number, dz: number) => {
    dispatch({type:'end'})
    setFurniture(previous => translateFurniture(previous,ids,dx,dz,roomWidth,roomLength,openings) ?? previous)
  },[openings,roomWidth,roomLength,setFurniture])

  function updateSelected(changes: Partial<Pick<FurnitureItem, 'x' | 'z' | 'rotation'>>) {
    if (!selectedItem) return
    const next = { ...selectedItem, ...changes }
    const limit = furnitureBounds(roomWidth, roomLength, next.rotation, next.kind, furnitureDimensions(next))
    if (!limit.fits) {
      setPlacementMessage('This item cannot fit at that angle. Enlarge the room first.')
      return
    }
    next.x = clampPosition(next.x, limit.maxX)
    next.z = clampPosition(next.z, limit.maxZ)
    if (furniture.some((item) => item.id !== next.id && overlaps(next, item))) {
      setPlacementMessage('That position or rotation overlaps another item.')
      return
    }
    if (blocksDoor(next,openings,roomLength,roomWidth)) {setPlacementMessage('This would block the door.');return}
    setFurniture((previous) => previous.map((item) => item.id === next.id ? next : item))
    setPlacementMessage('')
  }

  function addFurniture(kind: FurnitureKind) {
    const item = findFreeFurniture(roomWidth, roomLength, furniture, crypto.randomUUID(), kind, openings)
    if (!item) {
      setPlacementMessage('No free position found. Move existing furniture or enlarge the room.')
      return
    }
    setFurniture((previous) => [...previous, item])
    setOpeningSelection(null);setSelectedId(item.id)
    setPlacementMessage(`${furnitureCatalogue[kind].label} added in a free position.`)
  }

  async function exportImage() {
    if (walking || exporting || !imageExporter.current) return
    const view = floorPlan ? 'floor-plan' : 'overview'
    setExporting(true);setExportMessage('Preparing PNG…')
    try {
      const blob = await imageExporter.current.capture()
      downloadPng(blob,`room-for-thought-${view}.png`)
      setExportMessage('PNG download started.')
    } catch (error) {
      setExportMessage(error instanceof Error ? error.message : 'Image export failed. Please try again.')
    } finally {setExporting(false)}
  }

  function commitNumeric(field: FurnitureField, value: number): string | null {
    if (!selectedItem) return 'Select furniture first.'
    const next = numericFurnitureEdit(selectedItem,field,value,furniture,roomWidth,roomLength,openings)
    if (typeof next === 'string') return next
    dispatch({type:'end'})
    setFurniture(previous => previous.map(item => item.id === next.id ? next : item))
    setPlacementMessage('Exact furniture value applied.')
    return null
  }

  function resizeSelected(axis: keyof FurnitureDimensions, value: number) {
    if (!selectedItem || selectedItem.kind === 'diningChair') return
    const dimensions = {...furnitureDimensions(selectedItem),[axis]:value}
    if (!validDimensions(selectedItem.kind,dimensions)) return
    const next = {...selectedItem,dimensions}
    if (!validPlacement(next,furniture,roomWidth,roomLength,openings)) {
      setPlacementMessage(blocksDoor(next,openings,roomLength,roomWidth) ? 'This would block the door.' : 'That size would cross a wall or overlap furniture. Move the item or enlarge the room first.')
      return
    }
    setFurniture(previous => previous.map(item => item.id === next.id ? next : item))
    setPlacementMessage('Furniture dimensions updated.')
  }

  function duplicateSelected() {
    if (!selectedItem) return
    const copy = findDuplicatePosition(roomWidth, roomLength, furniture, selectedItem, crypto.randomUUID(), openings)
    if (!copy) {
      setPlacementMessage('No free position found for a copy. Move furniture or enlarge the room.')
      return
    }
    setFurniture(previous => [...previous, copy])
    setOpeningSelection(null);setSelectedId(copy.id)
    setPlacementMessage(`${furnitureCatalogue[copy.kind].label} duplicated. The copy is selected.`)
  }

  function moveFurnitureToOtherRoom() {
    if(!selectedItem)return
    const next=transferFurniture(layoutProject,activeRoomIndex,selectedItem.id,destination)
    if(typeof next==='string'){setPlacementMessage(next);return}
    dispatch({type:'end'});dispatch({type:'edit',update:()=>next})
    walkthrough.current?.exit()
    setRoomIndex(destination);setOpeningSelection(null);setOpeningMessage('')
    setSelectedId(selectedItem.id)
    setPlacementMessage(`${furnitureCatalogue[selectedItem.kind].label} moved to ${roomName(next,destination)}.`)
  }

  function setSelectedColour(colour: string | undefined) {
    if (!selectedItem) return
    setFurniture(items => items.map(item => item.id === selectedItem.id ? recolourFurniture(item,colour) : item))
  }

  function deleteSelected() {
    setFurniture((previous) => previous.filter((item) => item.id !== selectedId))
    setSelectedId(null)
    setPlacementMessage('')
  }

  function updateOpenings(next: Opening[]) {
    if(layoutProject.adjacent && next.some(o => o.id!==CONNECTION_ID && o.wall===(activeRoomIndex===0?'right':'left'))) {
      setOpeningMessage('This is the shared wall. Its connecting doorway is managed by the two-room layout.');return false
    }
    const error = openingError(next, roomWidth, roomHeight, roomLength)
    if (error) { setOpeningMessage(error); return false }
    if (hasBlockedDoor(furniture,next,roomLength,roomWidth)) {setOpeningMessage('This door swing would overlap furniture. Move the furniture first.');return false}
    const layoutIssue=layoutError(updateRoomProject(layoutProject,activeRoomIndex,p=>({...p,openings:next})))
    if(layoutIssue){setOpeningMessage(layoutIssue);return false}
    setOpenings(next)
    if(openingSelection?.roomIndex===activeRoomIndex && !next.some(o=>o.id===openingSelection.id))setOpeningSelection(null)
    setOpeningMessage('')
    return true
  }

  function addOpening(kind: Opening['kind']) {
    const base = { id: crypto.randomUUID(), kind, wall: openingWall,
      ...(kind === 'door' ? {hingeSide:'left' as const} : {}),
      width: kind === 'door' ? 0.9 : 1.2,
      height: kind === 'door' ? 2.1 : 1,
      sillHeight: kind === 'door' ? 0 : 0.9 }
    for (let i=0; i<=Math.ceil(wallSpan(openingWall,roomWidth,roomLength)*10); i++) {
      for (const sign of [1,-1]) {
        const candidate = {...base, offset: sign*i/10}
        if (!openingError([...openings,candidate],roomWidth,roomHeight,roomLength) && !hasBlockedDoor(furniture,[...openings,candidate],roomLength,roomWidth)) {
          if(layoutError(updateRoomProject(layoutProject,activeRoomIndex,p=>({...p,openings:[...openings,candidate]}))))continue
          if(updateOpenings([...openings,candidate])){setSelectedId(null);setOpeningSelection({roomIndex:activeRoomIndex,id:candidate.id});setOpeningWall(candidate.wall)}
          return
        }
      }
    }
    setOpeningMessage('No free space for this opening and its clearance. Move furniture, enlarge the room, or move the other opening.')
  }

  function addAdjacentRoom() {
    const next=attachRoom(layoutProject,activeRoomIndex,attachWall,newWidth,newLength,attachShift,crypto.randomUUID())
    if(typeof next==='string'){setPlacementMessage(next);return}
    dispatch({type:'end'});dispatch({type:'edit',update:()=>next})
    setRoomIndex(next.layout!.rooms.length-1);setSelectedId(null);setOpeningSelection(null);setFloorPlan(true);setMeasuring(false)
    setPlacementMessage('Room added with a connecting door. Resize it using Room dimensions. Undo removes the room and connection together.')
  }
  function removeRoom() {
    const next=removeLayoutRoom(layoutProject,activeRoomIndex)
    if(typeof next==='string'){setPlacementMessage(next);return}
    dispatch({type:'edit',update:()=>next});chooseRoom(0);setPlacementMessage('Room removed. Undo restores the room and everything inside it.')
  }
  const selectFurniture = useCallback((id:string|null,toggle=false)=>{
    setOpeningSelection(null)
    setSelection(previous => !id ? [] : toggle ? (previous.includes(id) ? previous.filter(entry=>entry!==id) : [...previous,id]) : [id])
  },[])
  function selectOpening(index:number,id:string) {
    const room=selectedRoomProject(layoutProject,index)
    const opening=room.openings.find(o=>o.id===id)
    if(!opening)return
    setSelectedId(null);setRoomIndex(index);setOpeningWall(opening.wall)
    setOpeningSelection({roomIndex:index,id});setOpeningMessage('')
    if(openingPanel.current)openingPanel.current.open=true
  }
  function moveSelectedOpening(index:number,id:string,offset:number) {
    const next=moveOpening(layoutProject,index,id,offset)
    if(typeof next==='string'){setOpeningMessage(next);setPlacementMessage(next);return}
    dispatch({type:'end'});dispatch({type:'edit',update:()=>next})
    setOpeningMessage('');setPlacementMessage('Opening moved.')
  }
  function positionConnection(offset:number):string|null {
    const next=moveOpening(layoutProject,activeRoomIndex,openingSelection?.id??CONNECTION_ID,offset)
    if(typeof next==='string'){setPlacementMessage(next);return next}
    dispatch({type:'edit',update:()=>next})
    setPlacementMessage('Connecting door position updated.')
    return null
  }
  function chooseRoom(index:number) {setOpeningSelection(null);walkthrough.current?.exit();setRoomIndex(index);setSelectedId(null);setOpeningMessage('')}
  function loadDesign(project: Project) {
    setOpeningSelection(null)
    setRoomIndex(0)
    dispatch({type:'load',project})
    setSelectedId(project.furniture[0]?.id ?? null)
    setOpeningMessage('')
    setPlacementMessage('')
    setStorageMessage('')
  }

  return (
    <div className="editor-shell"
        onPointerDownCapture={event => beginControl(event.target)}
        onFocusCapture={event => beginControl(event.target)}
        onKeyDownCapture={event => { if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','PageUp','PageDown'].includes(event.key)) beginControl(event.target) }}
        onKeyUpCapture={endControl} onBlurCapture={endControl}>
      <header className="editor-header">
        <div className="brand"><span className="brand-mark" aria-hidden="true">⌂</span><div><h1>Interior Design Visualiser</h1><p>Your room, your possibilities</p></div></div>
        <div className="history-actions">
          <button type="button" title="Undo (⌘/Ctrl+Z)" disabled={!history.past.length && !history.start} onClick={() => dispatch({type:'undo'})}>↶ Undo</button>
          <button type="button" title="Redo (⌘/Ctrl+Shift+Z)" disabled={!history.future.length} onClick={() => dispatch({type:'redo'})}>↷ Redo</button>
        </div>
      </header>
      <main className="editor-grid">
        <aside className="editor-panel setup-panel" aria-label="Design and room settings">
          <div className="panel-heading"><h2>Design studio</h2><p>Build the space. Explore a style.</p></div>
          <details open><summary>Saved designs</summary><div className="panel-section">
            <DesignManager project={layoutProject} onLoad={loadDesign} />
          </div></details>
          <details open><summary>Room dimensions</summary><div className="panel-section">
          <RoomNameInput key={`${activeRoomIndex}:${currentRoomName}`} name={currentRoomName} index={activeRoomIndex}
            onCommit={name=>{dispatch({type:'end'});edit(project=>({...project,room:{...project.room,name}}))}} />
        <label>
          Room width: {roomWidth.toFixed(1)} m
          <input
            type="range"
            min={minRoomWidth}
            max={maxRoomWidth}
            step={widthStep}
            value={roomWidth}
            onChange={(event) => {
              updateLayout(Number(event.target.value), roomLength)
            }}
          />
        </label>
        <label>
          Room length: {roomLength.toFixed(1)} m
          <input type="range" min={minRoomLength} max={Math.max(10, roomLength)} step="0.5"
            disabled={Boolean(layoutProject.adjacent)} value={roomLength} onChange={(event) => updateLayout(roomWidth, Number(event.target.value))} />
        </label>
        <label>
          Ceiling height: {roomHeight.toFixed(1)} m
          <input
            type="range"
            min="2"
            max="4"
            step="0.1"
            disabled={allRooms.length>1} value={roomHeight}
            onChange={(event) => {
              const height = Number(event.target.value)
              const error = openingError(openings, roomWidth, height, roomLength)
              if (error) { setPlacementMessage(error); return }
              setRoomHeight(height)
              setPlacementMessage('')
            }}
          />
        </label>
            <p>Minimum width for this arrangement: {minRoomWidth.toFixed(1)} m</p>
            <div className="room-actions">
        <button
          type="button"
          className="counter"
          disabled={roomWidth >= maxRoomWidth}
          onClick={() => updateLayout(Math.min(maxRoomWidth, roomWidth + widthStep), roomLength)}
        >
          Increase room width
        </button>
        <button
          type="button"
          className="counter"
          disabled={Boolean(layoutProject.adjacent)} onClick={() => updateLayout(roomWidth, roomLength + 1)}
        >
          Increase room length
        </button>
        <button
          type="button"
          className="counter"
          disabled={roomWidth <= minRoomWidth}
          onClick={() => updateLayout(Math.max(minRoomWidth, roomWidth - widthStep), roomLength)}
        >
          Decrease room width
        </button>
        <button
          type="button"
          className='counter'
          onClick={() => {
            dispatch({type:'edit',update:()=>initialProject});setRoomIndex(0)
            setOpeningMessage('')
            setSelectedId('table-1')
            setPlacementMessage('')
            setStorageMessage('Room reset. Your saved design is unchanged.')
          }}
        >
          Reset room
        </button>
            </div>
            <p role="status">{storageMessage}</p>
          </div></details>
          <details ref={openingPanel}><summary>Doors &amp; windows</summary><div className="panel-section">
        <fieldset>
          <legend>Wall openings — {currentRoomName}</legend>
          <label>Add to wall<select value={openingWall} onChange={event=>setOpeningWall(event.target.value as Wall)}>
            {WALLS.map(wall=><option key={wall} value={wall}>{wall[0].toUpperCase()+wall.slice(1)}</option>)}
          </select></label>
          <button type="button" onClick={() => addOpening('door')}>Add door</button>
          <button type="button" onClick={() => addOpening('window')}>Add window</button>
          <p>Dimensions are in metres. Doors open inward to 90°. Hinge sides are named as seen from inside the room facing the selected wall. Furniture must stay outside the swing area.</p>
          <label>Selected opening<select value={openingSelection?.roomIndex===activeRoomIndex && openings.some(o=>o.id===openingSelection.id) ? openingSelection.id : ''}
            onChange={event=>event.target.value ? selectOpening(activeRoomIndex,event.target.value) : setOpeningSelection(null)}>
            <option value="">Choose an opening</option>
            {openings.map((o,index)=><option key={o.id} value={o.id}>{isConnection(layoutProject,o.id) ? 'Connecting door' : `${o.kind==='door'?'Door':'Window'} ${index+1}`} — {o.wall} wall</option>)}
          </select></label>
          {!openingSelection && <p>Click a door or window in the room or choose an opening above to edit it.</p>}
          {openings.filter(o=>openingSelection?.roomIndex===activeRoomIndex && o.id===openingSelection.id).map(o => <fieldset key={o.id}>
            <legend>{isConnection(layoutProject,o.id) ? 'Connecting door' : o.kind === 'door' ? 'Door' : 'Window'} — {o.wall} wall</legend>
            <label>Wall<select disabled={isConnection(layoutProject,o.id)} value={o.wall} onChange={event=>{
              const wall=event.target.value as Wall
              dispatch({type:'end'})
              if(updateOpenings(openings.map(item=>item.id===o.id ? {...item,wall} : item)))setOpeningWall(wall)
            }}>{WALLS.map(wall=><option key={wall} value={wall}>{wall[0].toUpperCase()+wall.slice(1)}</option>)}</select></label>
            {o.kind === 'door' && <label>Hinge side
              <select value={o.hingeSide ?? 'left'} onChange={event => {
                const hingeSide = event.target.value as 'left' | 'right'
                dispatch({type:'end'})
                if(isConnection(layoutProject,o.id)){
                  const next=editConnection(layoutProject,activeRoomIndex,o.id,{hingeSide})
                  if(typeof next==='string')setOpeningMessage(next)
                  else {dispatch({type:'edit',update:()=>next});setOpeningMessage('')}
                } else updateOpenings(openings.map(item => item.id === o.id ? {...item,hingeSide} : item))
              }}>
                <option value="left">Left hinge</option><option value="right">Right hinge</option>
              </select>
            </label>}
            {isConnection(layoutProject,o.id) ? <>
              <FurnitureSlider itemId={o.id} label="Position from shared wall centre" unit="m" value={o.offset}
                min={-(wallSpan(o.wall,roomWidth,roomLength)/2-o.width/2-.1)} max={wallSpan(o.wall,roomWidth,roomLength)/2-o.width/2-.1} step={.05}
                onSlide={positionConnection} onCommit={offset=>{dispatch({type:'end'});return positionConnection(offset)}} />
              <p>Shared connecting door: {o.width.toFixed(2)} m wide × {o.height.toFixed(2)} m high. Opens into the attached room; hinge sides are viewed from that room. Position must stay within the shared wall section; changes apply to both rooms.</p>
            </> : <>
            {(['offset','width','height','sillHeight'] as const).filter(key => o.kind !== 'door' || key !== 'sillHeight').map(key => (
              <label key={key} style={{display:'block'}}>
                {{offset:'Position from wall centre',width:'Opening width',height:'Opening height',sillHeight:'Height above floor'}[key]}: {o[key].toFixed(2)} m
                <input type="range" min={key === 'offset' ? -wallSpan(o.wall,roomWidth,roomLength)/2 : key === 'sillHeight' ? 0 : 0.4}
                  max={key === 'offset' ? wallSpan(o.wall,roomWidth,roomLength)/2 : key === 'width' ? wallSpan(o.wall,roomWidth,roomLength) : roomHeight}
                  step="0.05" value={o[key]}
                  onChange={event => updateOpenings(openings.map(item => item.id === o.id ? {...item,[key]:Number(event.target.value)} : item))} />
              </label>
            ))}
            <button type="button" onClick={() => updateOpenings(openings.filter(item => item.id !== o.id))}>Remove {o.kind}</button>
            </>}
          </fieldset>)}
          <p role="status">{openingMessage}</p>
        </fieldset>
          </div></details>
          <details open><summary>Lighting &amp; shadows</summary><div className="panel-section">
            <label><input type="checkbox" checked={lighting.shadows}
              onChange={event => edit(project => ({...project,lighting:{...project.lighting,shadows:event.target.checked}}))} /> Show shadows</label>
            <label>Light intensity: {lighting.intensity.toFixed(1)}
              <input type="range" min="0" max="4" step="0.1" value={lighting.intensity}
                onChange={event => edit(project => ({...project,lighting:{...project.lighting,intensity:Number(event.target.value)}}))} />
            </label>
            <label>Light direction: {lighting.direction}°
              <input type="range" min="0" max="360" step="5" value={lighting.direction}
                onChange={event => edit(project => ({...project,lighting:{...project.lighting,direction:Number(event.target.value)}}))} />
            </label>
            <p>Elevated studio lighting. Hidden cutaway walls do not cast shadows.</p>
          </div></details>
          <details><summary>Colours &amp; finishes</summary><div className="panel-section">
        <fieldset>
          <legend>Room finishes</legend>
          <p>Palette: {activeTheme ? themes[activeTheme].label : 'Custom'}</p>
          <div style={{display:'flex',gap:8,justifyContent:'center',flexWrap:'wrap'}}>
            {Object.entries(themes).map(([key, theme]) => (
              <button key={key} type="button" aria-pressed={activeTheme === key}
                onClick={() => setFinishes({...theme.finishes})}>{theme.label}</button>
            ))}
          </div>
          <label style={{display:'block'}}>
            Wall colour
            <input type="color" value={finishes.wallColor}
              onChange={event => setFinishes(previous => ({...previous,wallColor:event.target.value}))} />
          </label>
          <label style={{display:'block'}}>
            Floor colour
            <input type="color" value={finishes.floorColor}
              onChange={event => setFinishes(previous => ({...previous,floorColor:event.target.value}))} />
          </label>
          <label style={{display:'block'}}>
            Floor roughness: {finishes.floorRoughness.toFixed(2)} (smooth to matte)
            <input type="range" min="0" max="1" step="0.05" value={finishes.floorRoughness}
              onChange={event => setFinishes(previous => ({...previous,floorRoughness:Number(event.target.value)}))} />
          </label>
        </fieldset>
          </div></details>
        </aside>
        <section className="viewport-panel" aria-label="Interactive 3D room">
          <div className="viewport-toolbar">
            <div><strong>{currentRoomName}</strong><span>{roomWidth.toFixed(1)} × {roomLength.toFixed(1)} m · {floorArea.toFixed(1)} m²</span></div>
        <div className="view-actions">
          <label>Editing room<select value={activeRoomIndex} onChange={event=>chooseRoom(Number(event.target.value))} disabled={walking || exporting}>
            {allRooms.map(r=><option key={r.index} value={r.index}>{roomName(layoutProject,r.index)}</option>)}
          </select></label>
          <details className="room-attachment"><summary>Add / remove rooms</summary>
            <fieldset disabled={walking || exporting}>
              <legend>Attach a room to {currentRoomName}</legend>
              <label>Attach to wall<select value={attachWall} onChange={e=>setAttachWall(e.target.value as Wall)}>{WALLS.map(w=><option key={w} value={w}>{w}</option>)}</select></label>
              <label>New room width (m)<input type="number" min="1" max="10" step="0.5" value={newWidth} onChange={e=>setNewWidth(Number(e.target.value))}/></label>
              <label>New room depth (m)<input type="number" min="1" max="20" step="0.5" value={newLength} onChange={e=>setNewLength(Number(e.target.value))}/></label>
              <label>Alignment along wall (m)<input type="number" step="0.25" value={attachShift} onChange={e=>setAttachShift(Number(e.target.value))}/></label>
              <p>0 centres the new room. Positive alignment moves it right as you face the wall from inside {currentRoomName}. A connecting door is added automatically.</p>
              <button type="button" onClick={addAdjacentRoom}>Add room</button>
              <button type="button" disabled={activeRoomIndex===0} onClick={removeRoom}>Remove selected room</button>
              <p>Remove a room’s attached rooms first. Furniture in a removed room is restored by Undo.</p>
            </fieldset>
          </details>

          <button type="button" disabled={walking || exporting} onClick={exportImage}>{exporting ? 'Exporting…' : 'Export image'}</button>
          <button type="button" disabled={exporting} aria-pressed={!floorPlan && !walking} onClick={() => {setMeasuring(false);walkthrough.current?.exit();setFloorPlan(false)}}>Overview</button>
          <button type="button" disabled={exporting} aria-pressed={floorPlan} onClick={() => {walkthrough.current?.exit();setFloorPlan(true)}}>Floor plan</button>
          {floorPlan && <button type="button" disabled={exporting} aria-pressed={measuring} onClick={()=>setMeasuring(value=>!value)}>{measuring ? 'Exit measurement' : 'Measure distance'}</button>}
          <button type="button" disabled={floorPlan || exporting} title={floorPlan ? 'Switch to Overview to enter walkthrough' : undefined} aria-pressed={walking}
            onClick={() => walking ? walkthrough.current?.resume() : walkthrough.current?.enter()}>{walking ? 'Resume mouse-look' : 'Enter walkthrough'}</button>
        <label>
          <input
            type="checkbox"
            disabled={floorPlan || walking}
            checked={cutaway}
            onChange={(event) => {
              setCutaway(event.target.checked)
            }}
          />
          Cutaway view
        </label>
        <label><input type="checkbox" checked={snapEnabled} disabled={walking} onChange={event => setSnapEnabled(event.target.checked)} />Snap to grid</label>
        <label>Grid spacing
          <select value={gridSize} disabled={!snapEnabled || walking} onChange={event => setGridSize(Number(event.target.value))}>
            <option value={0.1}>10 cm</option><option value={0.25}>25 cm</option><option value={0.5}>50 cm</option>
          </select>
        </label>
        </div>
          </div>
          <div className="viewport-stage">
          <RoomScene
            measuring={measuring && floorPlan} onExitMeasuring={exitMeasuring}
            openingSelection={openingSelection} onOpeningSelect={selectOpening} onOpeningMove={moveSelectedOpening}
            layoutProject={layoutProject} activeRoomIndex={activeRoomIndex} onRoomSelect={chooseRoom}
            imageExporter={imageExporter}
            snapEnabled={snapEnabled} gridSize={gridSize}
            floorPlan={floorPlan} walking={walking} walkthrough={walkthrough} onWalking={setWalking} onWalkStatus={setWalkStatus}
            width={roomWidth}
            length={roomLength}
            height={roomHeight}
            cutaway={cutaway}
            openings={openings}
            finishes={finishes}
            lighting={lighting}
            furniture={furniture}
            selectedIds={selectedIds}
            onSelect={selectFurniture}
            onMove={moveFurniture}
            onFeedback={setPlacementMessage}
          />
          </div>
          <div className="viewport-footer">
            <p>{measuring && floorPlan ? 'Click two points to measure in metres · Scroll to zoom · Escape returns to editing · Measurements are temporary and excluded from exports' : walking ? 'WASD / arrows to walk · Mouse to look · Esc releases mouse · Overview returns to editing' : floorPlan ? 'Drag furniture or openings to move · Drag empty floor to pan · Scroll to zoom · Esc cancels dragging' : 'Drag furniture or openings to move · Drag the room to orbit · Scroll to zoom · Esc to cancel'}</p>
            {openings.some(o=>o.kind==='door') && <p>Outlined blue area: keep clear for the door’s full 90° swing.</p>}
            {hasBlockedDoor(furniture,openings,roomLength,roomWidth) && <p role="alert">Furniture blocks a door swing (red area). Move or resize the blocking items. This design can still be saved.</p>}
            {allRooms.length>1 && <p>{allRooms.length} connected rooms. Each room has its own width and depth; ceiling height is shared. Resizing keeps attached rooms connected and rejects overlaps or blocked doors.</p>}
            {exportMessage && <p role="status">{exportMessage}</p>}
            {walkStatus.message && <p role="status">{walkStatus.message}</p>}
            <p className="placement-status" role="status">{placementMessage || 'Green footprint: valid placement. Red footprint: blocked.'}</p>
          </div>
        </section>
        <aside className="editor-panel furniture-panel" aria-label="Furniture and selection">
          <div className="panel-heading"><h2>Furniture</h2><p>Add an item, then make it yours.</p></div>
          <div className="panel-section">
        <div>
          <FurnitureCatalogue onAdd={addFurniture} />
          <h3 className="selection-heading">Selected furniture</h3>
          <button type="button" disabled={!selectedItem} onClick={duplicateSelected}>Duplicate selected</button>
          {allRooms.length>1 && <><label>Move furniture to<select value={destination} onChange={e=>setTransferTarget(Number(e.target.value))}>{allRooms.filter(r=>r.index!==activeRoomIndex).map(r=><option key={r.index} value={r.index}>{roomName(layoutProject,r.index)}</option>)}</select></label><button type="button" disabled={!selectedItem || walking || exporting} onClick={moveFurnitureToOtherRoom}>Move to {roomName(layoutProject,destination)}</button></>}
          <button type="button" className="counter" disabled={!selectedItem} onClick={deleteSelected}>Delete selected</button>
          <label>
            Selected furniture
            <select value={selectedItem?.id ?? ''} onChange={(event) => selectFurniture(event.target.value || null)}>
              <option value="">{selectedIds.length>1 ? `${selectedIds.length} selected` : 'None'}</option>
              {furniture.map((item, index) => <option key={item.id} value={item.id}>{furnitureCatalogue[item.kind].label} {index + 1}</option>)}
            </select>
          </label>
          <p>{selectedIds.length} selected · Shift-click furniture to add or remove it. Drag a selected item to move the selection together.</p>
          <fieldset disabled={walking || exporting}>
            <legend>Group selection</legend>
            {furniture.map((item,index)=><label key={item.id}>
              <input type="checkbox" checked={selectedIds.includes(item.id)} onChange={()=>selectFurniture(item.id,true)} />
              {furnitureCatalogue[item.kind].label} {index+1}
            </label>)}
            <button type="button" onClick={()=>selectFurniture(null)}>Clear selection</button>
          </fieldset>
          {selectedIds.length>1 && <p>Drag any selected item in this room. Select one item to resize, rotate, recolour, duplicate, delete, or transfer it.</p>}
        </div>
        {selectedItem ? (
          <div>
            {selectedItem.kind !== 'diningChair' ? <fieldset>
              <legend>Furniture colour & dimensions</legend>
              <div className="furniture-colours" role="group" aria-label="Furniture colour presets">
                {['#829d98','#657e89','#d9c7ae','#9b6b43','#b66b53','#454545'].map(colour => <button
                  key={colour} type="button" aria-label={`Use furniture colour ${colour}`}
                  aria-pressed={selectedItem.colour===colour} style={{backgroundColor:colour}}
                  onClick={()=>{dispatch({type:'end'});setSelectedColour(colour)}} />)}
              </div>
              <label>Custom furniture colour
                <input type="color" value={selectedItem.colour ?? furnitureColours[selectedItem.kind as keyof typeof furnitureColours]}
                  onChange={event=>{dispatch({type:'begin'});setSelectedColour(event.target.value)}} />
              </label>
              <button type="button" disabled={selectedItem.colour===undefined}
                onClick={()=>{dispatch({type:'end'});setSelectedColour(undefined)}}>Reset furniture colour</button>
              <p>Dimensions</p>
              {(['width','depth','height'] as const).map(axis => {
                const [min,max] = dimensionLimits[selectedItem.kind as keyof typeof dimensionLimits][axis]
                const value = furnitureDimensions(selectedItem)[axis]
                return <FurnitureSlider key={axis} itemId={selectedItem.id}
                  label={axis[0].toUpperCase()+axis.slice(1)} unit="m" value={value} min={min} max={max} step={0.05}
                  onSlide={next => resizeSelected(axis,next)} onCommit={next => commitNumeric(axis,next)} />
              })}
            </fieldset> : <p>The leather dining chair keeps its original textures and fixed source-model dimensions.</p>}
            <section className="wall-clearances" aria-label="Distances to walls">
              <h3>Wall clearances</h3>
              <dl>{wallMeasurements(selectedItem,roomWidth,roomLength).map(m => <div key={m.wall}>
                <dt>{m.wall}</dt><dd>{formatClearance(m.distance)}</dd>
              </div>)}</dl>
              <p>From the rotated footprint to each wall. Floor-plan labels follow the drag preview; these values show the placed item.</p>
            </section>
            <FurnitureSlider itemId={selectedItem.id} label="Position X" unit="m" value={selectedItem.x}
              min={-bounds.maxX} max={bounds.maxX} step="any" disabled={bounds.maxX === 0}
              onSlide={x => updateSelected({x})} onCommit={x => commitNumeric('x',x)} />
            <FurnitureSlider itemId={selectedItem.id} label="Position Z" unit="m" value={selectedItem.z}
              min={-bounds.maxZ} max={bounds.maxZ} step="any" disabled={bounds.maxZ === 0}
              onSlide={z => updateSelected({z})} onCommit={z => commitNumeric('z',z)} />
            <FurnitureSlider itemId={selectedItem.id} label="Rotation" unit="degrees" value={selectedItem.rotation}
              min={0} max={360} step={15} onSlide={rotation => updateSelected({rotation})}
              onCommit={rotation => commitNumeric('rotation',rotation)} />
          </div>
        ) : <p>Select furniture to move or rotate it.</p>}
          </div>
          <div className="panel-tip"><strong>A little precision</strong><p>Drag to arrange quickly. Use the sliders for exact positioning and rotation.</p><p>Undo remembers up to 50 edits. Switching designs starts a fresh history.</p></div>
        </aside>
      </main>
    </div>
  )
}

export default App
