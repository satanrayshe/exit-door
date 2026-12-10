// The app's small set of building blocks. One dark palette, square corners, numbers in mono.
import { Image } from 'expo-image'
import React, { PropsWithChildren } from 'react'
import {
  ActivityIndicator,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TextProps,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { C, DOOR, type Door, mono } from '@/constants/theme'

type Tone = 'text' | 'muted' | 'faint' | 'green' | 'amber' | 'red'
type Size = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'hero'

const SIZES: Record<Size, TextStyle> = {
  xs: { fontSize: 11, lineHeight: 15 },
  sm: { fontSize: 13, lineHeight: 18 },
  md: { fontSize: 15, lineHeight: 21 },
  lg: { fontSize: 18, lineHeight: 24 },
  xl: { fontSize: 24, lineHeight: 30 },
  hero: { fontSize: 38, lineHeight: 44 },
}

export function T({
  size = 'md',
  tone = 'text',
  bold,
  num,
  caps,
  style,
  ...rest
}: TextProps & { size?: Size; tone?: Tone; bold?: boolean; num?: boolean; caps?: boolean }) {
  return (
    <Text
      {...rest}
      style={[
        SIZES[size],
        { color: C[tone] },
        bold ? { fontWeight: '700' } : null,
        num ? { fontFamily: mono, letterSpacing: -0.5 } : null,
        caps ? { textTransform: 'uppercase', letterSpacing: 1.2, fontSize: 11, lineHeight: 15 } : null,
        style,
      ]}
    />
  )
}

export function Screen({
  children,
  scroll = true,
  onRefresh,
  refreshing = false,
  edges = ['top'],
  testID,
}: PropsWithChildren<{
  scroll?: boolean
  onRefresh?: () => void
  refreshing?: boolean
  edges?: ('top' | 'bottom')[]
  testID?: string
}>) {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={edges} testID={testID}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            onRefresh ? (
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.green} colors={[C.green]} progressBackgroundColor={C.raised} />
            ) : undefined
          }
        >
          {children}
        </ScrollView>
      ) : (
        <View style={{ flex: 1, padding: 16, gap: 14 }}>{children}</View>
      )}
    </SafeAreaView>
  )
}

export function Card({ children, style, tone }: PropsWithChildren<{ style?: StyleProp<ViewStyle>; tone?: 'green' | 'amber' | 'red' }>) {
  return <View style={[styles.card, tone ? { borderColor: C[tone] } : null, style]}>{children}</View>
}

export function Row({ children, style, gap = 10 }: PropsWithChildren<{ style?: StyleProp<ViewStyle>; gap?: number }>) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>
}

export const Spacer = () => <View style={{ flex: 1 }} />

export function Button({
  label,
  onPress,
  kind = 'primary',
  busy,
  disabled,
  testID,
  style,
}: {
  label: string
  onPress?: () => void
  kind?: 'primary' | 'secondary' | 'danger' | 'ghost'
  busy?: boolean
  disabled?: boolean
  testID?: string
  style?: StyleProp<ViewStyle>
}) {
  const off = disabled || busy
  const bg = kind === 'primary' ? C.green : kind === 'danger' ? C.red : kind === 'secondary' ? C.raised : 'transparent'
  const fg = kind === 'primary' || kind === 'danger' ? '#07140C' : C.text
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      testID={testID}
      disabled={off}
      onPress={onPress}
      android_ripple={{ color: '#00000033' }}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, opacity: off ? 0.45 : pressed ? 0.8 : 1 },
        kind === 'secondary' || kind === 'ghost' ? { borderWidth: 1, borderColor: C.line } : null,
        style,
      ]}
    >
      {busy ? <ActivityIndicator size="small" color={fg} /> : null}
      <Text style={{ color: fg, fontSize: 15, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  )
}

export function DoorChip({ door, small }: { door: Door; small?: boolean }) {
  const d = DOOR[door]
  return (
    <View style={{ backgroundColor: d.dim, paddingHorizontal: small ? 6 : 8, paddingVertical: small ? 2 : 3, borderRadius: 3 }}>
      <Text style={{ color: d.color, fontSize: small ? 10 : 11, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase' }}>
        {d.label}
      </Text>
    </View>
  )
}

export function TokenIcon({ uri, symbol, size = 36 }: { uri: string | null; symbol: string; size?: number }) {
  if (uri) {
    return <Image source={{ uri }} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: C.raised }} />
  }
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: C.raised, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: C.muted, fontWeight: '700', fontSize: size * 0.36 }}>{symbol.replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase() || '?'}</Text>
    </View>
  )
}

// Paper value as the full bar, exit value as the part that fits through the door.
export function ExitBar({ paper, exit, door, height = 10 }: { paper: number; exit: number; door: Door; height?: number }) {
  const share = paper > 0 ? Math.max(0, Math.min(1, exit / paper)) : 0
  return (
    <View style={{ height, backgroundColor: C.raised, borderRadius: 2, overflow: 'hidden', flexDirection: 'row' }}>
      <View style={{ width: `${share * 100}%`, backgroundColor: DOOR[door].color }} />
      <View style={{ flex: 1, backgroundColor: door === 'open' ? C.raised : C.redDim }} />
    </View>
  )
}

export function Attribution({ text = 'Data by CoinGecko API', url = 'https://www.coingecko.com/en/api/?utm_source=exit-door&utm_medium=referral' }: { text?: string; url?: string }) {
  return (
    <Pressable onPress={() => Linking.openURL(url).catch(() => {})} accessibilityRole="link" style={{ alignSelf: 'center', paddingVertical: 8 }}>
      <Text style={{ color: C.faint, fontSize: 12 }}>
        {text.replace('CoinGecko API', '')}
        <Text style={{ color: C.muted, textDecorationLine: 'underline' }}>CoinGecko API</Text>
      </Text>
    </Pressable>
  )
}

export function Notice({ title, body, tone = 'muted', children }: PropsWithChildren<{ title: string; body?: string; tone?: 'muted' | 'amber' | 'red' | 'green' }>) {
  const color = tone === 'muted' ? C.line : C[tone]
  return (
    <View style={[styles.card, { borderColor: color, gap: 6 }]}>
      <T bold>{title}</T>
      {body ? <T tone="muted" size="sm">{body}</T> : null}
      {children}
    </View>
  )
}

export function Loading({ label = 'Loading' }: { label?: string }) {
  return (
    <View style={{ alignItems: 'center', gap: 10, paddingVertical: 40 }}>
      <ActivityIndicator color={C.green} />
      <T tone="muted" size="sm">{label}</T>
    </View>
  )
}

export function Stat({ label, value, tone = 'text', align = 'left' }: { label: string; value: string; tone?: Tone; align?: 'left' | 'right' }) {
  return (
    <View style={{ flex: 1, alignItems: align === 'right' ? 'flex-end' : 'flex-start', gap: 2 }}>
      <T caps tone="faint">{label}</T>
      <T num size="lg" tone={tone}>{value}</T>
    </View>
  )
}

export function Divider() {
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: C.line }} />
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 6,
    padding: 14,
    gap: 10,
  },
  button: {
    minHeight: 48,
    borderRadius: 6,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
  },
})
