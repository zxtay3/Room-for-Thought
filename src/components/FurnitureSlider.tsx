import { useId, useRef, useState } from 'react'
import { parseNumericDraft } from '../lib/numericEdit'

type Props = {
  label:string; value:number; min:number; max:number; step:number | 'any'; unit:string
  itemId:string; disabled?:boolean; onSlide:(value:number)=>void; onCommit:(value:number)=>string | null
}
function NumericInput({label,value,min,max,disabled,onCommit}: Pick<Props,'label'|'value'|'min'|'max'|'disabled'|'onCommit'>) {
  const [draft,setDraft] = useState<string | null>(null)
  const [error,setError] = useState('')
  const cancel = useRef(false)
  const errorId = useId()
  function submit() {
    if (cancel.current) {cancel.current=false;return}
    if (draft === null) return
    const parsed = parseNumericDraft(draft,min,max)
    const message = typeof parsed === 'string' ? parsed : onCommit(parsed)
    setDraft(null)
    setError(message ?? '')
  }
  return <div className="numeric-input">
    <input type="text" inputMode="decimal" aria-label={`${label}, exact value`} value={draft ?? String(value)}
      disabled={disabled} aria-invalid={Boolean(error)} aria-describedby={error ? errorId : undefined}
      onChange={event => {setDraft(event.target.value);setError('')}} onBlur={submit}
      onKeyDown={event => {
        if (event.key === 'Enter') {event.preventDefault();event.currentTarget.blur()}
        if (event.key === 'Escape') {
          event.preventDefault();event.stopPropagation();cancel.current=true;setDraft(null);setError('');event.currentTarget.blur()
        }
      }} />
    {error && <span id={errorId} className="numeric-error" role="status">{error}</span>}
  </div>
}
export default function FurnitureSlider(props: Props) {
  const id = useId()
  return <div className="furniture-field">
    <label htmlFor={id}>{props.label} ({props.unit})</label>
    <div className="furniture-field-row">
      <input id={id} type="range" min={props.min} max={props.max} step={props.step} value={props.value}
        disabled={props.disabled} onChange={event => props.onSlide(Number(event.target.value))} />
      <NumericInput key={`${props.itemId}:${props.value}:${props.min}:${props.max}`} {...props} />
    </div>
  </div>
}
