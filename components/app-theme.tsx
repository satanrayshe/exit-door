import { PropsWithChildren } from 'react'
import { DarkTheme, ThemeProvider } from 'expo-router'
import { C } from '@/constants/theme'

const theme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: C.bg, card: C.bg, border: C.line, primary: C.green, text: C.text },
}

// The app has one look. It does not follow the system light mode.
export function useAppTheme() {
  return { colorScheme: 'dark' as const, isDark: true, theme }
}

export function AppTheme({ children }: PropsWithChildren) {
  return <ThemeProvider value={theme}>{children}</ThemeProvider>
}
