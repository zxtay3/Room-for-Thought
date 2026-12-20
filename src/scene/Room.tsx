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
    const wallThickness = 0.15
    const floorThickness = 0.1

    return (
        <group>
            {/*Floor ground level sits at y = 0 */}
            <mesh castShadow receiveShadow position={[0, -floorThickness / 2, 0]}>
                <boxGeometry
                    args={[
                        width + wallThickness * 2,
                        floorThickness,
                        length + wallThickness * 2]} />
                <meshStandardMaterial color={finishes.floorColor} roughness={finishes.floorRoughness} />
            </mesh>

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
