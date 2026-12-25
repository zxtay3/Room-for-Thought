export type RulerPoint = {x:number;z:number}
export type RulerState = {start:RulerPoint|null;end:RulerPoint|null;hover:RulerPoint|null}
export const emptyRuler: RulerState = {start:null,end:null,hover:null}
export function rulerDistance(a:RulerPoint,b:RulerPoint):number { return Math.hypot(b.x-a.x,b.z-a.z) }
export function rulerStep(state:RulerState,action:{type:'click'|'hover';point:RulerPoint}|{type:'clear'}):RulerState {
  if(action.type==='clear')return emptyRuler
  if(!Number.isFinite(action.point.x)||!Number.isFinite(action.point.z))return state
  if(action.type==='hover')return state.start&&!state.end ? {...state,hover:action.point} : state
  return !state.start||state.end ? {start:action.point,end:null,hover:null} : {...state,end:action.point,hover:null}
}
