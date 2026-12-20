type TableProps = {
  width: number
  depth: number
  height: number
  selected?: boolean; opacity?: number
}

export default function Table({ width, depth, height, selected = false, opacity = 1 }: TableProps) {
  const topThickness = 0.08
  const legThickness = 0.08
  const legHeight = height - topThickness
  const legX = (width - legThickness) / 2
  const legZ = (depth - legThickness) / 2

  return (
    <group>
      {/* The group origin is on the floor beneath the table's centre. */}
      <mesh castShadow={opacity === 1} receiveShadow position={[0, height - topThickness / 2, 0]}>
        <boxGeometry args={[width, topThickness, depth]} />
        <meshStandardMaterial transparent={opacity < 1} opacity={opacity} depthWrite={opacity === 1} color={selected ? '#3b82f6' : '#9b6b43'} />
      </mesh>

      <mesh castShadow={opacity === 1} receiveShadow position={[-legX, legHeight / 2, -legZ]}>
        <boxGeometry args={[legThickness, legHeight, legThickness]} />
        <meshStandardMaterial transparent={opacity < 1} opacity={opacity} depthWrite={opacity === 1} color="#49382b" />
      </mesh>
      <mesh castShadow={opacity === 1} receiveShadow position={[legX, legHeight / 2, -legZ]}>
        <boxGeometry args={[legThickness, legHeight, legThickness]} />
        <meshStandardMaterial transparent={opacity < 1} opacity={opacity} depthWrite={opacity === 1} color="#49382b" />
      </mesh>
      <mesh castShadow={opacity === 1} receiveShadow position={[-legX, legHeight / 2, legZ]}>
        <boxGeometry args={[legThickness, legHeight, legThickness]} />
        <meshStandardMaterial transparent={opacity < 1} opacity={opacity} depthWrite={opacity === 1} color="#49382b" />
      </mesh>
      <mesh castShadow={opacity === 1} receiveShadow position={[legX, legHeight / 2, legZ]}>
        <boxGeometry args={[legThickness, legHeight, legThickness]} />
        <meshStandardMaterial transparent={opacity < 1} opacity={opacity} depthWrite={opacity === 1} color="#49382b" />
      </mesh>
    </group>
  )
}
