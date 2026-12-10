import React from 'react'
import { View } from 'react-native'
import Svg, { Polyline } from 'react-native-svg'
import { C } from '@/constants/theme'

export function Sparkline({ values, height = 56, color = C.muted }: { values: number[]; height?: number; color?: string }) {
  if (values.length < 2) return null
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1
  const w = 300
  const points = values
    .map((v, i) => `${((i / (values.length - 1)) * w).toFixed(1)},${(height - 4 - ((v - min) / span) * (height - 8)).toFixed(1)}`)
    .join(' ')
  return (
    <View style={{ height }}>
      <Svg width="100%" height={height} viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none">
        <Polyline points={points} fill="none" stroke={color} strokeWidth={1.6} />
      </Svg>
    </View>
  )
}
