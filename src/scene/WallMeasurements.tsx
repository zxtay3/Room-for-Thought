import { useRef } from 'react'
import { Html } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { Vector3 } from 'three'
import type { Group } from 'three'
import { wallMeasurements, formatClearance } from '../lib/measurements'
import type { FurnitureItem } from '../lib/furniture'

// Draw dimensions in screen space so room geometry cannot cover them.
export default function WallMeasurements({item,width,length}:{item:FurnitureItem;width:number;length:number}) {
  const {size} = useThree()
  const anchor = useRef<Group>(null)
  const svg = useRef<SVGSVGElement>(null)
  const measurements = wallMeasurements(item,width,length)
  useFrame(({camera,size}) => {
    const root = svg.current
    if (!root) return
    camera.updateMatrixWorld()
    anchor.current?.updateWorldMatrix(true,false)
    const project = (point: [number,number,number]) => {
      const p = new Vector3(...point)
      if(anchor.current)p.applyMatrix4(anchor.current.matrixWorld)
      p.project(camera)
      return [(p.x+1)*size.width/2, (1-p.y)*size.height/2]
    }
    measurements.forEach((m,index) => {
      const group = root.children[index]
      if (!group) return
      const [x1,y1] = project(m.start), [x2,y2] = project(m.end)
      const dx=x2-x1, dy=y2-y1, distance=Math.hypot(dx,dy)
      const nx=distance>0.01 ? -dy/distance*5 : 0
      const ny=distance>0.01 ? dx/distance*5 : 5
      group.children[0].setAttribute('d', `M${x1},${y1}L${x2},${y2} M${x1-nx},${y1-ny}L${x1+nx},${y1+ny} M${x2-nx},${y2-ny}L${x2+nx},${y2+ny}`)
      // Keep labels inside the viewport, including at zero-clearance walls.
      const x=Math.max(84,Math.min(size.width-84,(x1+x2)/2))
      const y=Math.max(16,Math.min(size.height-16,(y1+y2)/2))
      group.children[1].setAttribute('transform',`translate(${x},${y})`)
    })
  })
  return <group ref={anchor}><Html fullscreen calculatePosition={(_object,_camera,viewport) => [viewport.width/2,viewport.height/2]}
    style={{pointerEvents:'none'}} zIndexRange={[20,20]}>
    <svg ref={svg} width={size.width} height={size.height} className="wall-measurement-overlay" aria-label="Selected furniture wall clearances">
      {measurements.map(m => <g key={m.wall} fill="none" stroke={m.distance < -.005 ? '#b42318' : '#174f83'}>
        <path strokeWidth="2" />
        <g>
          <rect x="-80" y="-12" width="160" height="24" rx="4" fill="white" fillOpacity="0.96" strokeWidth="1" />
          <text textAnchor="middle" dominantBaseline="central" fill="currentColor" stroke="none" fontSize="12" fontWeight="600">{m.wall}: {formatClearance(m.distance)}</text>
        </g>
      </g>)}
    </svg>
  </Html></group>
}
