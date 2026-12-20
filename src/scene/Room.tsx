import { WALLS, wallSpan, wallTransform } from '../lib/walls'
import { WALL_THICKNESS } from '../lib/doorClearance'
import type { Finishes } from '../lib/finishes'
import '@react-three/fiber'
import OpeningWall from './OpeningWall'
import type { Wall } from '../lib/walls'
import type { Opening } from '../lib/openings'

type RoomProps = {
    selectedOpeningId?: string
    onOpeningSelect?: (id:string)=>void
    width: number
    length: number
    height: number
    omitWall?: Wall
    sharedWall?: Wall
    hideWalls?: boolean
    cutaway: boolean
    openings: Opening[]
    finishes: Finishes
}

export default function Room({ selectedOpeningId, onOpeningSelect, width, length, height, omitWall, sharedWall, hideWalls = false, cutaway, openings, finishes }: RoomProps) {
    const wallThickness = WALL_THICKNESS
    const floorThickness = 0.1
    // In plan view the visible floor matches the interior placement bounds.
    const joinedWall=omitWall ?? sharedWall
    const joinedSide=joinedWall==='left' || joinedWall==='right'
    const floorWidth = hideWalls ? width : width + wallThickness * (joinedSide ? 1 : 2)
    const floorX = hideWalls || !joinedSide ? 0 : (joinedWall==='left' ? wallThickness/2 : -wallThickness/2)
    const floorLength = hideWalls ? length : length + wallThickness * 2
    const boundaryThickness = 0.02

    return (
        <group>
            {/*Floor ground level sits at y = 0 */}
            <mesh castShadow receiveShadow position={[floorX, -floorThickness / 2, 0]}>
                <boxGeometry
                    args={[
                        floorWidth,
                        floorThickness,
                        floorLength]} />
                <meshStandardMaterial color={finishes.floorColor} roughness={finishes.floorRoughness} />
            </mesh>

            {hideWalls && <group>
                {[-1, 1].map(side => <group key={side}>
                    <mesh position={[side * (width - boundaryThickness) / 2, 0.012, 0]}
                        rotation={[-Math.PI / 2, 0, 0]} raycast={() => {}}>
                        <planeGeometry args={[boundaryThickness, length]} />
                        <meshBasicMaterial color="#254f46" toneMapped={false} />
                    </mesh>
                    <mesh position={[0, 0.012, side * (length - boundaryThickness) / 2]}
                        rotation={[-Math.PI / 2, 0, 0]} raycast={() => {}}>
                        <planeGeometry args={[width, boundaryThickness]} />
                        <meshBasicMaterial color="#254f46" toneMapped={false} />
                    </mesh>
                </group>)}
            </group>}

            <group visible={!hideWalls}>
              {WALLS.filter(wall=>wall!==omitWall).map(wall => {
                const transform=wallTransform(wall,width,length)
                return <group key={wall} position={[transform.x,0,transform.z]} rotation={[0,transform.rotation,0]}
                  visible={wall===sharedWall || !cutaway || (wall !== 'front' && wall !== 'right')}>
                  <OpeningWall selectedOpeningId={selectedOpeningId} onOpeningSelect={wall===sharedWall ? onOpeningSelect : undefined} width={wallSpan(wall,width,length)+wallThickness*2} height={height}
                    thickness={wallThickness} openings={openings.filter(o=>o.wall===wall)} wallColor={finishes.wallColor} />
                </group>
              })}
            </group>
        </group>
    )
}
