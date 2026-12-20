import { parseProject } from './projectStorage'
import type { Project } from './projectStorage'
export type DesignFile = { name: string; project: Project }
export type WritableHandle = {
  name: string
  getFile: () => Promise<File>
  createWritable: () => Promise<{write: (text: string) => Promise<void>; close: () => Promise<void>; abort: () => Promise<void>}>
  isSameEntry: (other: WritableHandle) => Promise<boolean>
}
type Pickers = {
  showSaveFilePicker?: (options: unknown) => Promise<WritableHandle>
  showOpenFilePicker?: (options: unknown) => Promise<WritableHandle[]>
}
export const filePickers = () => window as Window & Pickers
export const fileTypes = [{description:'Interior design',accept:{'application/json':['.json']}}]
export function parseDesignFile(text: string, filename: string): DesignFile {
  const data = JSON.parse(text)
  if (data?.format === 'interior-design') {
    if (data.fileVersion !== 1 || typeof data.name !== 'string' || !data.name.trim() || data.name.length > 80) throw new Error('Invalid design file.')
    return {name:data.name.trim(),project:parseProject(JSON.stringify(data.project))}
  }
  return {name:filename.replace(/\.json$/i,'').slice(0,80) || 'Imported design',project:parseProject(text)}
}
export async function writeDesignFile(handle: WritableHandle, design: DesignFile) {
  const project = parseProject(JSON.stringify(design.project))
  const text = JSON.stringify({format:'interior-design',fileVersion:1,name:design.name,project},null,2)
  const stream = await handle.createWritable()
  try { await stream.write(text); await stream.close() }
  catch (error) { try { await stream.abort() } catch { /* Already closed or permission lost. */ } throw error }
}
