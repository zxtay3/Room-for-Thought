export function canvasPng(canvas: Pick<HTMLCanvasElement,'toBlob'>): Promise<Blob> {
  return new Promise((resolve,reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('The browser could not create the PNG image.')), 'image/png')
  })
}
export function downloadPng(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href=url; link.download=filename
  document.body.appendChild(link)
  try { link.click() } finally {
    link.remove()
    // Give the browser time to begin reading the download before releasing it.
    window.setTimeout(() => URL.revokeObjectURL(url),1000)
  }
}
