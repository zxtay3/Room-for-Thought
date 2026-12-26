import { sharedInterval, oppositeWall } from '../lib/multiRooms'
import DistanceRuler from './DistanceRuler'
import RoomLabel from './RoomLabel'
import { roomName } from '../lib/roomNames'
import { PCFShadowMap } from 'three'
import DraggableOpenings from './DraggableOpenings'
import { wallTransform } from '../lib/walls'
import { roomViews } from '../lib/adjacentRooms'
import type { Project } from '../lib/projectStorage'
import DoorClearances from './DoorClearances'
import ImageExporter from './ImageExporter'
import type { ImageExportActions } from './ImageExporter'
import { useMemo, useState } from 'react'
import FloorGrid from './FloorGrid'
import Walkthrough from './Walkthrough'
import type { WalkthroughActions, WalkthroughStatus } from './Walkthrough'
import RoomLighting from './RoomLighting'
import type { Lighting } from '../lib/lighting'
import type { Ref } from 'react'
import ViewCamera from './ViewCamera'
import type { Finishes } from '../lib/finishes'
import { Canvas } from '@react-three/fiber'
import Room from './Room'
import type { Opening } from '../lib/openings'
import DraggableFurniture from './DraggableFurniture'
import type { FurnitureItem } from '../lib/furniture'

type RoomSceneProps = {
    measuring: boolean
    onExitMeasuring: ()=>void
    openingSelection: {roomIndex:number;id:string} | null
    onOpeningSelect: (roomIndex:number,id:string)=>void
    onOpeningMove: (roomIndex:number,id:string,offset:number)=>void
    layoutProject: Project
    activeRoomIndex: number
    onRoomSelect: (index:number)=>void
    imageExporter: Ref<ImageExportActions>
    snapEnabled: boolean
    gridSize: number
    floorPlan: boolean
    walking: boolean
    walkthrough: Ref<WalkthroughActions>
    onWalkStatus: (status: WalkthroughStatus) => void
    onWalking: (active: boolean) => void
    width: number
    length: number
    height: number
    cutaway: boolean
    openings: Opening[]
    finishes: Finishes
    lighting: Lighting
    furniture: FurnitureItem[]
    selectedIds: string[]
    onSelect: (id: string | null, toggle?: boolean) => void
    onMove: (ids: string[], dx: number, dz: number) => void
    onFeedback: (text: string) => void
}

export default function RoomScene({
    measuring, onExitMeasuring, openingSelection, onOpeningSelect, onOpeningMove, layoutProject, activeRoomIndex, onRoomSelect, imageExporter, snapEnabled, gridSize, floorPlan, walking, walkthrough, onWalkStatus, onWalking, height, cutaway, lighting, selectedIds, onSelect, onMove, onFeedback,
}: RoomSceneProps) {
    const [capturing,setCapturing] = useState(false)
    const [openingPreview,setOpeningPreview]=useState<Project|null>(null)
    const displayProject=capturing ? layoutProject : openingPreview ?? layoutProject
    const {rooms,totalWidth,totalLength}=useMemo(()=>roomViews(displayProject),[displayProject])
    const length=totalLength
    const active=rooms[activeRoomIndex] ?? rooms[0]
    return (
        <div className="room-canvas">
            <Canvas shadows={{type:PCFShadowMap}} onPointerMissed={() => { if (!walking && !capturing && !measuring) onSelect(null) }} camera={{ position: [8, 10, 8], fov: 50 }}>
                <color attach="background" args={['#edf1f5']} />

                <RoomLighting width={totalWidth} length={length} height={height} lighting={lighting} />

                {rooms.map(room => <group key={room.index} position={[room.x,0,room.z]} userData={{roomIndex:room.index}}
                  onClick={event=>{if(!walking&&!capturing&&!measuring&&room.index!==activeRoomIndex){event.stopPropagation();onRoomSelect(room.index)}}}>
                  {floorPlan && !walking && <RoomLabel name={roomName(displayProject,room.index)} width={room.room.width} length={room.room.length} height={height} />}
                  <Room joined={!!displayProject.layout}
                    sharedWalls={displayProject.layout?.connections.filter(c=>c.parent===displayProject.layout!.rooms[room.index].id||c.child===displayProject.layout!.rooms[room.index].id).map(c=>c.parent===displayProject.layout!.rooms[room.index].id?c.wall:oppositeWall[c.wall])}
                    exclusions={displayProject.layout ? Object.fromEntries(['back','front','left','right'].map(w=>[w,displayProject.layout!.connections.filter(c=>c.parent===displayProject.layout!.rooms[room.index].id&&c.wall===w).map(c=>{const interval=sharedInterval(displayProject.layout!,c);return {low:interval.low-.15,high:interval.high+.15}})])) : undefined}
                    selectedOpeningId={!capturing && openingSelection?.roomIndex===room.index ? openingSelection.id : undefined}
                    onOpeningSelect={!walking && !capturing && !measuring ? id=>onOpeningSelect(room.index,id) : undefined} width={room.room.width} length={room.room.length} height={height} hideWalls={floorPlan}
                    omitWall={layoutProject.adjacent && room.index===0 ? 'right' : undefined}
                    sharedWall={layoutProject.adjacent && room.index===1 ? 'left' : undefined}
                    cutaway={walking ? false : cutaway} openings={room.openings} finishes={room.finishes} />
                  {floorPlan && !walking && !capturing && room.openings.map(door=>{
                    const t=wallTransform(door.wall,room.room.width,room.room.length)
                    return <group key={door.id} position={[t.x,0,t.z]} rotation={[0,t.rotation,0]}>
                      <mesh userData={{openingId:door.id}} position={[door.offset,.035,0]} rotation={[-Math.PI/2,0,0]}
                        onClick={event=>{if(measuring)return;event.stopPropagation();onOpeningSelect(room.index,door.id)}}>
                        <planeGeometry args={[door.width,.22]} />
                        <meshBasicMaterial color={openingSelection?.roomIndex===room.index && openingSelection.id===door.id ? '#3b82f6' : door.kind==='door' ? '#98734f' : '#69b6cf'} toneMapped={false} />
                      </mesh>
                    </group>
                  })}
                  {snapEnabled && !walking && !capturing && <FloorGrid width={room.room.width} length={room.room.length} spacing={gridSize} />}
                  {!walking && !capturing && <DoorClearances width={room.room.width} floorColour={room.finishes.floorColor} openings={room.openings} length={room.room.length} furniture={room.furniture} />}
                  <DraggableFurniture originX={room.x} originZ={room.z} roomIndex={room.index} openings={room.openings} cleanRender={capturing}
                    showMeasurements={floorPlan && !measuring && !walking && !capturing && room.index===activeRoomIndex}
                    snapEnabled={snapEnabled} gridSize={gridSize} enabled={!measuring && !walking && !capturing && room.index===activeRoomIndex}
                    furniture={room.furniture} width={room.room.width} length={room.room.length}
                    revision={JSON.stringify({height,openings:room.openings,finishes:room.finishes})}
                    selectedIds={capturing || room.index!==activeRoomIndex ? [] : selectedIds}
                    onSelect={onSelect} onMove={onMove} onFeedback={onFeedback} />
                </group>)}
                {layoutProject.adjacent && <mesh position={[rooms[1].x-rooms[1].room.width/2-.075,-.05,-displayProject.adjacent!.connection.offset]}>
                  <boxGeometry args={[.15,.1,layoutProject.adjacent.connection.width]} />
                  <meshStandardMaterial color={rooms[0].finishes.floorColor} />
                </mesh>}

                <DraggableOpenings project={layoutProject} floorPlan={floorPlan} enabled={!measuring && !walking && !capturing}
                  snapEnabled={snapEnabled} gridSize={gridSize} onSelect={onOpeningSelect} onMove={onOpeningMove}
                  onPreview={setOpeningPreview} onFeedback={onFeedback} />
                {measuring && <DistanceRuler key={`${activeRoomIndex}:${totalWidth}:${length}`} visible={!capturing} onExit={onExitMeasuring} />}
                <ViewCamera measuring={measuring} floorPlan={floorPlan} walking={walking || capturing} width={totalWidth} length={length} height={height} />
                <ImageExporter actions={imageExporter} capturing={capturing} onCapturing={setCapturing} />
                <Walkthrough layoutProject={layoutProject} activeRoomIndex={activeRoomIndex} actions={walkthrough} onStatus={onWalkStatus} width={active.room.width} length={active.room.length} height={height} furniture={active.furniture} onActive={onWalking} />
            </Canvas>
            {walking && <div className="walkthrough-overlay"><span className="walkthrough-crosshair" aria-hidden="true">+</span></div>}
        </div>
    )
}
