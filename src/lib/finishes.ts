export type Finishes = {
  wallColor: string
  floorColor: string
  floorRoughness: number
}

export const themes: Record<string, { label: string; finishes: Finishes }> = {
  warm: { label: 'Warm', finishes: { wallColor: '#e8e3dc', floorColor: '#c7ad8a', floorRoughness: 0.8 } },
  cool: { label: 'Cool', finishes: { wallColor: '#e4e8eb', floorColor: '#92989e', floorRoughness: 0.6 } },
  light: { label: 'Light', finishes: { wallColor: '#faf7f0', floorColor: '#dfcba9', floorRoughness: 0.9 } },
}
export const defaultFinishes: Finishes = { ...themes.warm.finishes }

export function parseFinishes(value: unknown): Finishes {
  if (typeof value !== 'object' || value === null) throw new Error('Invalid saved finishes.')
  const { wallColor, floorColor, floorRoughness } = value as Record<string, unknown>
  const validColor = (color: unknown): color is string => typeof color === 'string' && /^#[0-9a-fA-F]{6}$/.test(color)
  if (!validColor(wallColor) || !validColor(floorColor)
    || typeof floorRoughness !== 'number' || !Number.isFinite(floorRoughness)
    || floorRoughness < 0 || floorRoughness > 1) throw new Error('Invalid saved finishes.')
  return { wallColor, floorColor, floorRoughness }
}
