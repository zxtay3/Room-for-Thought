import { furnitureCatalogue } from '../lib/furniture'
import type { FurnitureKind } from '../lib/furniture'

// Small illustrations keep the catalogue quick to load without extra 3D canvases.
function FurniturePreview({kind}: {kind: FurnitureKind}) {
  if (kind === 'sofa' || kind === 'bed' || kind === 'wardrobe') return <svg viewBox="0 0 180 120" aria-hidden="true" focusable="false">
    <ellipse cx="90" cy="108" rx="65" ry="7" fill="#dce5dc" />
    {kind === 'sofa' ? <>
      <rect x="30" y="33" width="120" height="58" rx="10" fill="#657e89" />
      <rect x="38" y="63" width="51" height="25" rx="5" fill="#a3b7be" />
      <rect x="91" y="63" width="51" height="25" rx="5" fill="#a3b7be" />
      <path d="M29 58v36h122V58M43 94v12m94-12v12" fill="none" stroke="#455b65" strokeWidth="10" />
    </> : kind === 'bed' ? <>
      <rect x="37" y="15" width="106" height="60" rx="4" fill="#9b6b43" />
      <path d="M37 48h106l20 47H17Z" fill="#e5e0d5" stroke="#b5afa3" strokeWidth="3" />
      <path d="M17 95h146v10H17Z" fill="#795035" />
      <path d="M35 66h110l13 27H22Z" fill="#829d98" />
      <rect x="47" y="41" width="38" height="17" rx="5" fill="#faf7ef" /><rect x="95" y="41" width="38" height="17" rx="5" fill="#faf7ef" />
    </> : <>
      <rect x="41" y="9" width="98" height="98" rx="2" fill="#9b6b43" />
      <path d="M90 12v92" stroke="#644730" strokeWidth="3" />
      <path d="M81 51v18m18-18v18" stroke="#e4d5b5" strokeWidth="4" />
    </>}
  </svg>
  const table = kind === 'table'
  const leather = kind === 'diningChair'
  const colour = table ? '#9b6b43' : leather ? '#76503d' : '#56806c'
  return <svg viewBox="0 0 180 120" aria-hidden="true" focusable="false">
    <ellipse cx="90" cy="105" rx="62" ry="9" fill="#dce5dc" />
    {table ? <>
      <path d="M42 58v38M132 49v39M70 72v34M148 61v36" stroke="#49382b" strokeWidth="7" />
      <path d="M30 46 112 27 155 49 72 70Z" fill={colour} />
      <path d="M30 46v8l42 24 83-21v-8L72 70Z" fill="#795035" />
    </> : <>
      <path d="M63 68 58 100M111 59l8 32M82 79v29M130 69l7 31" stroke="#49382b" strokeWidth="6" />
      <path d="M58 65 108 53 135 68 83 83Z" fill={colour} />
      <path d="M58 65v7l25 17 52-14v-7L83 83Z" fill={leather ? '#50372d' : '#3f6253'} />
      <path d="M58 65 54 20Q78 8 105 13L108 53Z" fill={colour} stroke={leather ? '#50372d' : '#3f6253'} strokeWidth="3" />
      {leather && <path d="m62 25 36-8M62 31l3 24 35-8" fill="none" stroke="#a57c60" strokeWidth="1.5" />}
    </>}
  </svg>
}

export default function FurnitureCatalogue({onAdd}: {onAdd: (kind: FurnitureKind) => void}) {
  return <section className="furniture-catalogue" aria-labelledby="catalogue-heading">
    <h3 id="catalogue-heading">Catalogue <span>{Object.keys(furnitureCatalogue).length} items</span></h3>
    <p className="catalogue-note">Dimensions: width × depth × height. Previews are illustrations.</p>
    <div className="catalogue-list">
      {(Object.keys(furnitureCatalogue) as FurnitureKind[]).map(kind => {
        const item = furnitureCatalogue[kind]
        const dimensions = [item.width,item.depth,item.height].map(value => Number((value * 100).toFixed(1))).join(' × ')
        return <article className="catalogue-card" key={kind}>
          <div className="catalogue-preview"><FurniturePreview kind={kind} /></div>
          <div className="catalogue-details">
            <h4>{item.label}</h4>
            <p>{dimensions} cm</p>
            <button type="button" onClick={() => onAdd(kind)} aria-label={`Add ${item.label.toLowerCase()} to room`}>Add to room</button>
          </div>
          {kind === 'diningChair' && <details className="catalogue-credit">
            <summary>Model source & dimensions</summary>
            <p><a href="https://polyhaven.com/a/dining_chair_02" target="_blank" rel="noreferrer">Dining Chair 02 · Poly Haven ↗</a><br />James Ray Cock · CC0<br />Source model scale; not a verified retail product.</p>
          </details>}
        </article>
      })}
    </div>
  </section>
}
