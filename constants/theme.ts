// One dark palette, taken from emergency-exit signage: black field, signal green, amber and red.
export const C = {
  bg: '#0C0D0B',
  surface: '#151713',
  raised: '#1D201A',
  line: '#2B2F27',
  text: '#EEEDE6',
  muted: '#9C9D90',
  faint: '#6B6C62',
  green: '#35C46B',
  greenDim: '#143D25',
  amber: '#E7A53A',
  amberDim: '#40300F',
  red: '#EC5B4F',
  redDim: '#431A17',
} as const

export const mono = 'SpaceMono'

export type Door = 'open' | 'narrowing' | 'tight' | 'shut' | 'none'

export const DOOR: Record<Door, { label: string; color: string; dim: string }> = {
  open: { label: 'Open', color: C.green, dim: C.greenDim },
  narrowing: { label: 'Narrowing', color: C.amber, dim: C.amberDim },
  tight: { label: 'Tight', color: C.amber, dim: C.amberDim },
  shut: { label: 'Nearly shut', color: C.red, dim: C.redDim },
  none: { label: 'No exit', color: C.red, dim: C.redDim },
}
