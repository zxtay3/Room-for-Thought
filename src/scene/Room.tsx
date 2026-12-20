import { WALL_THICKNESS } from '../lib/doorClearance'
import type { Finishes } from '../lib/finishes'
import '@react-three/fiber'
import OpeningWall from './OpeningWall'
import type { Opening } from '../lib/openings'

type RoomProps = {
    width: number
    length: number
    height: number
    hideWalls?: boolean
    cutaway: boolean
    openings: Opening[]
    finishes: Finishes
}

export default function Room({ width, length, height, hideWalls = false, cutaway, openings, finishes }: RoomProps) {
    const wallThickness = WALL_THICKNESS
    const floorThickness = 0.1
    // In plan view the visible floor matches the interior placement bounds.
    const floorWidth = hideWalls ? width : width + wallThickness * 2
    const floorLength = hideWalls ? length : length + wallThickness * 2
    const boundaryThickness = 0.02

    return (
        <group>
            {/*Floor ground level sits at y = 0 */}
            <mesh castShadow receiveShadow position={[0, -floorThickness / 2, 0]}>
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
            <group position={[0, 0, -(length + wallThickness) / 2]}>
                <OpeningWall width={width + wallThickness * 2} height={height}
                    thickness={wallThickness} openings={openings} wallColor={finishes.wallColor} />
            </group>

            {/* Front wall */}
            <mesh
                visible={!cutaway}
                position={[0, height / 2, (length + wallThickness) / 2]}>
                <boxGeometry
                    args={[width + wallThickness * 2, height, wallThickness]}
                />
                <meshStandardMaterial color={finishes.wallColor} />
            </mesh>

            {/* Left wall */}
            <mesh castShadow receiveShadow position={[-(width + wallThickness) / 2, height / 2, 0]}>
                <boxGeometry args={[wallThickness, height, length + wallThickness * 2]} />
                <meshStandardMaterial color={finishes.wallColor} />
            </mesh>

            {/* Right wall */}
            <mesh
                visible={!cutaway}
                position={[(width + wallThickness) / 2, height / 2, 0]}>
                <boxGeometry args={[wallThickness, height, length + wallThickness * 2]} />
                <meshStandardMaterial color={finishes.wallColor} />
            </mesh>
            </group>
        </group>
    )
}
