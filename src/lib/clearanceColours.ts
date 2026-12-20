// Pick light/dark guide colours from the floor's relative luminance.
export function clearanceColours(floorColour: string, blocked: boolean) {
  const rgb = [1,3,5].map(offset => parseInt(floorColour.slice(offset,offset+2),16)/255)
  const linear = rgb.map(value => value <= .04045 ? value/12.92 : ((value+.055)/1.055)**2.4)
  const lightFloor = .2126*linear[0]+.7152*linear[1]+.0722*linear[2] > .179
  return {
    fill: blocked ? (lightFloor ? '#b00020' : '#ff9aab') : (lightFloor ? '#064c9c' : '#68e5ff'),
    outline: lightFloor ? '#111111' : '#ffffff',
  }
}
