import DoorClearances from './DoorClearances'
import ImageExporter from './ImageExporter'
import type { ImageExportActions } from './ImageExporter'
import { useState } from 'react'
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
    imageExporter, snapEnabled, gridSize, floorPlan, walking, walkthrough, onWalkStatus, onWalking, width, length, height, cutaway, openings, finishes, lighting, furniture, selectedId, onSelect, onMove, onFeedback,
}: RoomSceneProps) {
    const [capturing,setCapturing] = useState(false)
    return (
        <div className="room-canvas">
            <Canvas shadows onPointerMissed={() => { if (!walking && !capturing) onSelect(null) }} camera={{ position: [8, 10, 8], fov: 50 }}>
                <color attach="background" args={['#edf1f5']} />

                <RoomLighting width={width} length={length} height={height} lighting={lighting} />

                <Room
                    width={width}
                    length={length}
                    height={height}
                    hideWalls={floorPlan}
                    cutaway={walking ? false : cutaway}
                    openings={openings}
                    finishes={finishes}
                />

                {snapEnabled && !walking && !capturing && <FloorGrid width={width} length={length} spacing={gridSize} />}
                {!walking && !capturing && <DoorClearances width={width} floorColour={finishes.floorColor} openings={openings} length={length} furniture={furniture} />}
                <DraggableFurniture openings={openings} cleanRender={capturing} showMeasurements={floorPlan && !walking && !capturing} snapEnabled={snapEnabled} gridSize={gridSize} enabled={!walking && !capturing} furniture={furniture} width={width} length={length}
                    revision={JSON.stringify({height,openings,finishes})} selectedId={capturing ? null : selectedId}
                    onSelect={onSelect} onMove={onMove} onFeedback={onFeedback} />

                <ViewCamera floorPlan={floorPlan} walking={walking || capturing} width={width} length={length} height={height} />
                <ImageExporter actions={imageExporter} capturing={capturing} onCapturing={setCapturing} />
                <Walkthrough actions={walkthrough} onStatus={onWalkStatus} width={width} length={length} height={height} furniture={furniture} onActive={onWalking} />
            </Canvas>
            {walking && <div className="walkthrough-overlay"><span className="walkthrough-crosshair" aria-hidden="true">+</span></div>}
        </div>
    )
}
