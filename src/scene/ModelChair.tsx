import { Component, Suspense, useEffect, useLayoutEffect, useMemo } from 'react'
import type { ReactNode } from 'react'
import { Html, useGLTF } from '@react-three/drei'
import { Box3, Mesh, MeshStandardMaterial, Vector3 } from 'three'
import Chair from './Chair'
import { furnitureCatalogue } from '../lib/furniture'

type Props = { selected?: boolean; opacity?: number }
const definition = furnitureCatalogue.diningChair
const path = '/models/polyhaven-dining-chair-02/dining_chair_02_1k.gltf'

class ModelBoundary extends Component<{children: ReactNode; fallback: ReactNode}, {failed: boolean}> {
  state = {failed:false}
  static getDerivedStateFromError() { return {failed:true} }
  render() { return this.state.failed ? this.props.fallback : this.props.children }
}

function LoadedChair({selected=false,opacity=1}: Props) {
  const {scene} = useGLTF(path)
  const instance = useMemo(() => {
    const copy = scene.clone(true)
    copy.traverse(object => {
      if (object instanceof Mesh) {
        object.material = Array.isArray(object.material)
          ? object.material.map(material => material.clone()) : object.material.clone()
      }
    })
    // glTF is already in metres. Translate only: preserve the original proportions.
    const bounds = new Box3().setFromObject(copy)
    const centre = bounds.getCenter(new Vector3())
    copy.position.set(-centre.x,-bounds.min.y,-centre.z)
    return copy
  },[scene])
  useLayoutEffect(() => {
    instance.traverse(object => {
      if (!(object instanceof Mesh)) return
      object.castShadow = opacity === 1
      object.receiveShadow = true
      const materials = Array.isArray(object.material) ? object.material : [object.material]
      for (const material of materials) {
        material.transparent = opacity < 1
        material.opacity = opacity
        material.depthWrite = opacity === 1
        if (material instanceof MeshStandardMaterial) {
          material.emissive.set(selected ? '#235aab' : '#000000')
          material.emissiveIntensity = selected ? 0.35 : 0
        }
        material.needsUpdate = true
      }
    })
  },[instance,selected,opacity])
  useEffect(() => () => {
    instance.traverse(object => {
      if (object instanceof Mesh) {
        const materials = Array.isArray(object.material) ? object.material : [object.material]
        materials.forEach(material => material.dispose())
      }
    })
  },[instance])
  // Geometry/textures belong to the shared loader cache; only materials are per instance.
  return <primitive object={instance} dispose={null} />
}

export default function ModelChair(props: Props) {
  const placeholder = <Chair {...definition} {...props} />
  return <ModelBoundary fallback={<group>{placeholder}<Html center position={[0,1.1,0]} style={{pointerEvents:'none',whiteSpace:'nowrap',fontSize:11}}>Chair model unavailable — placeholder shown</Html></group>}>
    <Suspense fallback={placeholder}><LoadedChair {...props} /></Suspense>
  </ModelBoundary>
}
