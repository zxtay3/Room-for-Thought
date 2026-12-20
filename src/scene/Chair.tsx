type ChairProps = { width: number; depth: number; height: number; selected?: boolean; opacity?: number }

export default function Chair({ width, depth, height, selected = false, opacity = 1 }: ChairProps) {
  const seatHeight = height / 2
  const thickness = 0.06
  const legHeight = seatHeight - thickness
  return (
    <group>
      <mesh castShadow={opacity === 1} receiveShadow position={[0, seatHeight - thickness / 2, 0]}>
        <boxGeometry args={[width, thickness, depth]} />
        <meshStandardMaterial transparent={opacity < 1} opacity={opacity} depthWrite={opacity === 1} color={selected ? '#3b82f6' : '#56806c'} />
      </mesh>
      <mesh castShadow={opacity === 1} receiveShadow position={[0, seatHeight + (height - seatHeight) / 2, -(depth - thickness) / 2]}>
        <boxGeometry args={[width, height - seatHeight, thickness]} />
        <meshStandardMaterial transparent={opacity < 1} opacity={opacity} depthWrite={opacity === 1} color={selected ? '#3b82f6' : '#56806c'} />
      </mesh>
      {[-1, 1].flatMap((x) => [-1, 1].map((z) => (
        <mesh castShadow={opacity === 1} receiveShadow key={`${x},${z}`} position={[x * (width - thickness) / 2, legHeight / 2, z * (depth - thickness) / 2]}>
          <boxGeometry args={[thickness, legHeight, thickness]} />
          <meshStandardMaterial transparent={opacity < 1} opacity={opacity} depthWrite={opacity === 1} color="#49382b" />
        </mesh>
      )))}
    </group>
  )
}
