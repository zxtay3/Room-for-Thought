import { CONNECTION_ID, roomViews } from '../lib/adjacentRooms'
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
    connectionSelected: boolean
    onConnectionSelect: ()=>void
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
    selectedId: string | null
    onSelect: (id: string | null) => void
    onMove: (id: string, x: number, z: number) => void
    onFeedback: (text: string) => void
}

export default function RoomScene({
    connectionSelected, onConnectionSelect, layoutProject, activeRoomIndex, onRoomSelect, imageExporter, snapEnabled, gridSize, floorPlan, walking, walkthrough, onWalkStatus, onWalking, height, cutaway, lighting, selectedId, onSelect, onMove, onFeedback,
}: RoomSceneProps) {
    const [capturing,setCapturing] = useState(false)
    const {rooms,totalWidth}=useMemo(()=>roomViews(layoutProject),[layoutProject])
    const length=layoutProject.room.length
    const active=rooms[activeRoomIndex] ?? rooms[0]
    return (
        <div className="room-canvas">
            <Canvas shadows onPointerMissed={() => { if (!walking && !capturing) onSelect(null) }} camera={{ position: [8, 10, 8], fov: 50 }}>
                <color attach="background" args={['#edf1f5']} />

                <RoomLighting width={totalWidth} length={length} height={height} lighting={lighting} />

                {rooms.map(room => <group key={room.index} position={[room.x,0,0]} userData={{roomIndex:room.index}}
                  onClick={event=>{if(!walking&&!capturing&&room.index!==activeRoomIndex){event.stopPropagation();onRoomSelect(room.index)}}}>
                  <Room selectedOpeningId={connectionSelected && !capturing ? CONNECTION_ID : undefined}
                    onOpeningSelect={!walking && !capturing ? id=>{if(id===CONNECTION_ID)onConnectionSelect()} : undefined} width={room.room.width} length={length} height={height} hideWalls={floorPlan}
                    omitWall={layoutProject.adjacent && room.index===0 ? 'right' : undefined}
                    sharedWall={layoutProject.adjacent && room.index===1 ? 'left' : undefined}
                    cutaway={walking ? false : cutaway} openings={room.openings} finishes={room.finishes} />
                  {snapEnabled && !walking && !capturing && <FloorGrid width={room.room.width} length={length} spacing={gridSize} />}
                  {!walking && !capturing && <DoorClearances width={room.room.width} floorColour={room.finishes.floorColor} openings={room.openings} length={length} furniture={room.furniture} />}
                  <DraggableFurniture originX={room.x} roomIndex={room.index} openings={room.openings} cleanRender={capturing}
                    showMeasurements={floorPlan && !walking && !capturing && room.index===activeRoomIndex}
                    snapEnabled={snapEnabled} gridSize={gridSize} enabled={!walking && !capturing && room.index===activeRoomIndex}
                    furniture={room.furniture} width={room.room.width} length={length}
                    revision={JSON.stringify({height,openings:room.openings,finishes:room.finishes})}
                    selectedId={capturing || room.index!==activeRoomIndex ? null : selectedId}
                    onSelect={onSelect} onMove={onMove} onFeedback={onFeedback} />
                </group>)}
                {layoutProject.adjacent && <mesh position={[rooms[1].x-rooms[1].room.width/2-.075,-.05,-layoutProject.adjacent.connection.offset]}>
                  <boxGeometry args={[.15,.1,layoutProject.adjacent.connection.width]} />
                  <meshStandardMaterial color={rooms[0].finishes.floorColor} />
                </mesh>}

                {floorPlan && layoutProject.adjacent && !capturing && <mesh
                  position={[rooms[1].x-rooms[1].room.width/2-.075,.035,-layoutProject.adjacent.connection.offset]}
                  rotation={[-Math.PI/2,0,0]} onClick={event=>{event.stopPropagation();onConnectionSelect()}}>
                  <planeGeometry args={[.22,layoutProject.adjacent.connection.width]} />
                  <meshBasicMaterial color={connectionSelected ? '#3b82f6' : '#98734f'} toneMapped={false} />
                </mesh>}
                <ViewCamera floorPlan={floorPlan} walking={walking || capturing} width={totalWidth} length={length} height={height} />
                <ImageExporter actions={imageExporter} capturing={capturing} onCapturing={setCapturing} />
                <Walkthrough layoutProject={layoutProject} activeRoomIndex={activeRoomIndex} actions={walkthrough} onStatus={onWalkStatus} width={active.room.width} length={length} height={height} furniture={active.furniture} onActive={onWalking} />
            </Canvas>
            {walking && <div className="walkthrough-overlay"><span className="walkthrough-crosshair" aria-hidden="true">+</span></div>}
        </div>
    )
}
