import type { Project } from './projectStorage'
export type History = { past: Project[]; present: Project; future: Project[]; start: Project | null }
export type HistoryAction =
  | { type: 'edit'; update: (project: Project) => Project }
  | { type: 'begin' | 'end' | 'undo' | 'redo' }
  | { type: 'load'; project: Project }
const same = (a: Project,b: Project) => JSON.stringify(a) === JSON.stringify(b)
export const createHistory = (project: Project): History => ({past:[],present:structuredClone(project),future:[],start:null})
function finish(state: History): History {
  if (!state.start) return state
  return same(state.start,state.present) ? {...state,start:null}
    : {...state,past:[...state.past,state.start].slice(-50),future:[],start:null}
}
export function historyReducer(state: History, action: HistoryAction): History {
  if (action.type === 'load') return createHistory(action.project)
  if (action.type === 'begin') return state.start ? state : {...state,start:state.present}
  if (action.type === 'end') return finish(state)
  if (action.type === 'edit') {
    const next = action.update(state.present)
    if (same(next,state.present)) return state
    const present = structuredClone(next)
    return state.start ? {...state,present} : {past:[...state.past,state.present].slice(-50),present,future:[],start:null}
  }
  const settled=finish(state)
  if (action.type === 'undo') {
    if (!settled.past.length) return settled
    return {past:settled.past.slice(0,-1),present:settled.past.at(-1)!,future:[settled.present,...settled.future],start:null}
  }
  if (!settled.future.length) return settled
  return {past:[...settled.past,settled.present].slice(-50),present:settled.future[0],future:settled.future.slice(1),start:null}
}
