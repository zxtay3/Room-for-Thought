import { filePickers, fileTypes, parseDesignFile, writeDesignFile } from '../lib/designFiles'
import type { WritableHandle, DesignFile } from '../lib/designFiles'
import { useState, useRef } from 'react'
import type { Project } from '../lib/projectStorage'
import { projectSnapshot, readLibrary, writeLibrary } from '../lib/designLibrary'
import type { Design } from '../lib/designLibrary'

type Props = { project: Project; onLoad: (project: Project) => void }
export default function DesignManager({project, onLoad}: Props) {
  const [initial] = useState(() => {
    try { return { designs: readLibrary(window.localStorage), error: '' } }
    catch { return { designs: [] as Design[], error: 'Could not read saved designs. Reload after restoring access; existing storage will not be overwritten.' } }
  })
  const [designs, setDesigns] = useState(initial.designs)
  const designsRef = useRef(initial.designs)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [name, setName] = useState('Untitled design')
  const [baseline, setBaseline] = useState(() => projectSnapshot(project))
  const [baselineName, setBaselineName] = useState('Untitled design')
  const [message, setMessage] = useState(initial.error)
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [handles, setHandles] = useState<Record<string, WritableHandle>>({})
  const [busy, setBusy] = useState(false)
  const [pendingImport, setPendingImport] = useState<{handle: WritableHandle; design: DesignFile} | null>(null)
  const supportsFiles = !!filePickers().showSaveFilePicker && !!filePickers().showOpenFilePicker
  const dirty = baseline !== projectSnapshot(project) || name.trim() !== baselineName

  function persist(next: Design[]) {
    if (initial.error) { setMessage(initial.error); return false }
    try { writeLibrary(window.localStorage, next); setDesigns(next); designsRef.current = next; return true }
    catch { setMessage('Could not save changes. Storage may be full or unavailable; your current work is unchanged.'); return false }
  }
  async function save(asCopy = false) {
    if (busy || initial.error) return false
    const cleanName = name.trim()
    if (!cleanName) { setMessage('Enter a design name first.'); return false }
    if (!supportsFiles) { setMessage('This browser cannot update local files. Open this app in a desktop browser with file-access support, such as Chrome or Edge.'); return false }
    const id = asCopy || !activeId ? crypto.randomUUID() : activeId
    const entry: Design = {id,name:asCopy ? `${cleanName.slice(0,75)} copy` : cleanName,project:structuredClone(project)}
    setBusy(true)
    try {
      const handle = handles[id] ?? await filePickers().showSaveFilePicker!({
        suggestedName: `${entry.name.replace(/[\\/:*?"<>|]/g,'-')}.json`,types:fileTypes,
      })
      for (const [otherId, other] of Object.entries(handles)) {
        if (otherId !== id && await handle.isSameEntry(other)) throw new Error('Choose a different file: that file belongs to another open design.')
      }
      await writeDesignFile(handle,entry)
      setHandles(previous => ({...previous,[id]:handle}))
      const next = designs.some(d => d.id === id) ? designs.map(d => d.id === id ? entry : d) : [...designs,entry]
      let cached = true
      try { writeLibrary(window.localStorage,next) } catch { cached = false }
      setDesigns(next)
      designsRef.current = next
      setActiveId(id); setName(entry.name); setBaselineName(entry.name)
      setBaseline(projectSnapshot(entry.project))
      setMessage(`Saved to ${handle.name}.` + (cached ? ' Future saves update this same file.' : ' Browser backup failed, but the file was saved.'))
      return true
    } catch (error) {
      setMessage(error instanceof Error && error.name === 'AbortError' ? 'Save cancelled. Your changes are still here.'
        : `File was not saved. ${error instanceof Error ? error.message : 'Check file access and try again.'}`)
      return false
    } finally { setBusy(false) }
  }
  function acceptImport(value: {handle: WritableHandle; design: DesignFile}) {
    const id = crypto.randomUUID()
    const entry = {id,...value.design,project:structuredClone(value.design.project)}
    const next = [...designsRef.current,entry]
    if (!persist(next)) return
    setHandles(previous => ({...previous,[id]:value.handle}))
    onLoad(structuredClone(entry.project))
    setActiveId(id);setName(entry.name);setBaselineName(entry.name)
    setBaseline(projectSnapshot(entry.project));setPendingImport(null);setConfirmDelete(false)
    setMessage(`Opened ${value.handle.name}. Save will update this file.`)
  }
  async function openFile() {
    if (!supportsFiles || busy) return
    setBusy(true)
    try {
      const [handle] = await filePickers().showOpenFilePicker!({types:fileTypes,multiple:false})
      const file = await handle.getFile()
      if (file.size > 10 * 1024 * 1024) throw new Error('Design files must be smaller than 10 MB.')
      const design = parseDesignFile(await file.text(),file.name)
      for (const existing of Object.values(handles)) {
        if (await handle.isSameEntry(existing)) throw new Error('This file is already open. Choose its design from the saved-design list.')
      }
      if (dirty) setPendingImport({handle,design})
      else acceptImport({handle,design})
    } catch (error) {
      setMessage(error instanceof Error && error.name === 'AbortError' ? 'Open cancelled.'
        : `Could not open design. ${error instanceof Error ? error.message : 'Invalid file.'} Your current design is unchanged.`)
    } finally { setBusy(false) }
  }
  function switchTo(id: string) {
    const design = designs.find(d => d.id === id)
    if (!design) return
    onLoad(structuredClone(design.project))
    setActiveId(id); setName(design.name); setBaselineName(design.name)
    setBaseline(projectSnapshot(design.project)); setPendingId(null); setConfirmDelete(false)
    setMessage(`Loaded “${design.name}”.`)
  }
  function requestSwitch(id: string) {
    if (!id || id === activeId) return
    if (dirty) setPendingId(id)
    else switchTo(id)
  }
  function remove() {
    if (!activeId || !persist(designs.filter(d => d.id !== activeId))) return
    setActiveId(null); setConfirmDelete(false)
    setMessage('Saved design deleted. The current arrangement is still here; use Save to keep it again.')
  }
  return <fieldset disabled={busy}>
    <legend>Design alternatives</legend>
    <label>Saved design <select value={activeId ?? ''} onChange={e => requestSwitch(e.target.value)} disabled={pendingId !== null || pendingImport !== null}>
      <option value="" disabled>Choose a saved design</option>
      {designs.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
    </select></label>
    <label style={{display:'block'}}>Design name <input maxLength={80} value={name} onChange={e => setName(e.target.value)} disabled={pendingId !== null || pendingImport !== null} /></label>
    <div style={{display:'flex',gap:8,justifyContent:'center',flexWrap:'wrap'}}>
      <button type="button" disabled={!!initial.error || pendingId !== null || pendingImport !== null} onClick={() => save()}>Save design</button>
      <button type="button" disabled={!!initial.error || pendingId !== null || pendingImport !== null} onClick={() => save(true)}>Duplicate design</button>
      <button type="button" disabled={!supportsFiles || !!initial.error || pendingId !== null || pendingImport !== null} onClick={openFile}>Open design file</button>
      <button type="button" disabled={!activeId || !!initial.error || pendingId !== null || pendingImport !== null} onClick={() => setConfirmDelete(true)}>Delete saved design</button>
    </div>
    <p>{dirty ? 'Unsaved changes' : activeId ? 'Saved' : 'Not saved yet'}. {activeId && handles[activeId] ? `File: ${handles[activeId].name}` : 'Choose a file on your next Save.'}</p>
    <p>Save updates the same chosen file. After refreshing, use Open design file to reconnect it, or select that existing file when saving. A duplicate needs a different file.</p>
    {!supportsFiles && <p role="alert">This browser does not support saving back to local files. Use a supported desktop browser such as Chrome or Edge.</p>}
    {pendingId && <div role="alert">
      <p>Save your changes before switching designs?</p>
      <button type="button" onClick={async () => { if (await save()) switchTo(pendingId) }}>Save and switch</button>
      <button type="button" onClick={() => switchTo(pendingId)}>Discard and switch</button>
      <button type="button" onClick={() => setPendingId(null)}>Cancel</button>
    </div>}
    {pendingImport && <div role="alert">
      <p>Save your changes before opening this file?</p>
      <button type="button" onClick={async () => { if (await save()) acceptImport(pendingImport) }}>Save and open</button>
      <button type="button" onClick={() => acceptImport(pendingImport)}>Discard and open</button>
      <button type="button" onClick={() => setPendingImport(null)}>Cancel</button>
    </div>}
    {confirmDelete && <div role="alert">
      <p>Delete this saved design? Your current arrangement will remain in the editor. The file on your computer will not be deleted.</p>
      <button type="button" onClick={remove}>Confirm delete</button>
      <button type="button" onClick={() => setConfirmDelete(false)}>Cancel</button>
    </div>}
    <p role="status">{message}</p>
  </fieldset>
}
