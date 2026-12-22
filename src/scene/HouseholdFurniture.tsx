import type { FurnitureDimensions } from '../lib/furniture'

type Props = FurnitureDimensions & {
  kind: 'sofa' | 'bed' | 'wardrobe'
  colour?: string
  opacity?: number
}
type Part = { position: [number, number, number]; size: [number, number, number]; colour: string; tint?: boolean }

// Parts use a unit footprint centred on X/Z and a floor-level origin.
// Scaling the whole assembly keeps every visible part inside the collision bounds.
const parts: Record<Props['kind'], Part[]> = {
  sofa: [
    {position:[0,.25,0],size:[1,.3,1],colour:'#657e89',tint:true},
    {position:[0,.7,-.4],size:[1,.6,.2],colour:'#657e89',tint:true},
    ...[-1,1].map((side): Part => ({position:[side*.44,.56,.05],size:[.12,.42,.9],colour:'#657e89',tint:true})),
    ...[-1,1].map((side): Part => ({position:[side*.215,.46,.1],size:[.42,.16,.78],colour:'#a3b7be',tint:true})),
    ...[-1,1].flatMap(x => [-1,1].map((z): Part => ({position:[x*.4,.05,z*.38],size:[.08,.1,.08],colour:'#49382b'}))),
  ],
  bed: [
    {position:[0,.2,0],size:[1,.25,1],colour:'#9b6b43'},
    {position:[0,.65,-.46],size:[1,.7,.08],colour:'#9b6b43'},
    {position:[0,.43,.04],size:[.96,.21,.92],colour:'#e5e0d5'},
    {position:[0,.55,.2],size:[.96,.04,.6],colour:'#829d98',tint:true},
    ...[-1,1].map((side): Part => ({position:[side*.24,.57,-.28],size:[.4,.07,.2],colour:'#faf7ef'})),
    ...[-1,1].flatMap(x => [-1,1].map((z): Part => ({position:[x*.42,.04,z*.42],size:[.08,.08,.08],colour:'#49382b'}))),
  ],
  wardrobe: [
    {position:[0,.5,-.025],size:[1,1,.95],colour:'#795035'},
    ...[-1,1].map((side): Part => ({position:[side*.25,.5,.46],size:[.49,.98,.02],colour:'#b48b62',tint:true})),
    ...[-1,1].map((side): Part => ({position:[side*.045,.5,.485],size:[.015,.12,.03],colour:'#e4d5b5'})),
  ],
}

export default function HouseholdFurniture({kind,width,depth,height,colour,opacity=1}: Props) {
  return <group scale={[width,height,depth]}>
    {parts[kind].map((part,index) => <mesh key={index} position={part.position} castShadow={opacity===1} receiveShadow>
      <boxGeometry args={part.size} />
      <meshStandardMaterial color={part.tint && colour ? colour : part.colour} transparent={opacity<1} opacity={opacity} depthWrite={opacity===1} />
    </mesh>)}
  </group>
}
