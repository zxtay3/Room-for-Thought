import { useState } from 'react'
import { MAX_ROOM_NAME, normaliseRoomName } from '../lib/roomNames'
export default function RoomNameInput({name,index,onCommit}: {name:string;index:number;onCommit:(name:string)=>void}) {
  const [draft,setDraft]=useState(name)
  return <label>Room name
    <input type="text" value={draft} maxLength={MAX_ROOM_NAME}
      onChange={event=>setDraft(event.target.value)}
      onBlur={()=>{const next=normaliseRoomName(draft,index);setDraft(next);if(next!==name)onCommit(next)}}
      onKeyDown={event=>{
        if(event.key==='Enter'){event.preventDefault();event.currentTarget.blur()}
        if(event.key==='Escape'){event.preventDefault();setDraft(name)}
      }} />
  </label>
}
