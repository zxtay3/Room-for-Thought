import { loadProject, parseProject } from './projectStorage'
import type { Project } from './projectStorage'
export const LIBRARY_KEY = 'interior-design-library'
export type Design = { id: string; name: string; project: Project }
export function parseLibrary(text: string): Design[] {
  const data = JSON.parse(text)
  if (!data || data.version !== 1 || !Array.isArray(data.designs)) throw new Error('Invalid design library.')
  const ids = new Set<string>()
  return data.designs.map((entry: unknown) => {
    if (!entry || typeof entry !== 'object') throw new Error('Invalid design.')
    const d = entry as Record<string, unknown>
    if (typeof d.id !== 'string' || !d.id || ids.has(d.id) || typeof d.name !== 'string'
      || !d.name.trim() || d.name.trim().length > 80) throw new Error('Invalid design name or ID.')
    ids.add(d.id)
    return { id: d.id, name: d.name.trim(), project: parseProject(JSON.stringify(d.project)) }
  })
}
export function readLibrary(storage: Pick<Storage, 'getItem'>): Design[] {
  const text = storage.getItem(LIBRARY_KEY)
  if (text !== null) return parseLibrary(text)
  const legacy = loadProject(storage)
  return legacy ? [{ id: 'legacy-design', name: 'My first design', project: legacy }] : []
}
export function writeLibrary(storage: Pick<Storage, 'setItem'>, designs: Design[]) {
  const text = JSON.stringify({version: 1, designs})
  parseLibrary(text)
  storage.setItem(LIBRARY_KEY, text)
}
export const projectSnapshot = (project: Project) => JSON.stringify(parseProject(JSON.stringify(project)))
