import { furnitureDimensions } from './furniture'
import type { FurnitureItem } from './furniture'
import { furnitureBounds } from './furnitureBounds'
type Point = [number,number,number]
export function wallMeasurements(item: FurnitureItem,width:number,length:number) {
  const {spanX,spanZ} = furnitureBounds(width,length,item.rotation,item.kind,furnitureDimensions(item))
  const edges = [
    {wall:'Left',distance:width/2+item.x-spanX/2,start:[item.x-spanX/2,.03,item.z],end:[-width/2,.03,item.z]},
    {wall:'Right',distance:width/2-item.x-spanX/2,start:[item.x+spanX/2,.03,item.z],end:[width/2,.03,item.z]},
    {wall:'Back',distance:length/2+item.z-spanZ/2,start:[item.x,.03,item.z-spanZ/2],end:[item.x,.03,-length/2]},
    {wall:'Front',distance:length/2-item.z-spanZ/2,start:[item.x,.03,item.z+spanZ/2],end:[item.x,.03,length/2]},
  ]
  return edges.map(edge => ({...edge,distance:Math.abs(edge.distance)<1e-9?0:edge.distance,
    start:edge.start as Point,end:edge.end as Point,
    label:[(edge.start[0]+edge.end[0])/2,.03,(edge.start[2]+edge.end[2])/2] as Point}))
}
export function formatClearance(distance:number) {
  return `${Math.abs(distance)<.005 ? '0.00' : distance.toFixed(2)} m${distance < -.005 ? ' (outside)' : ''}`
}
