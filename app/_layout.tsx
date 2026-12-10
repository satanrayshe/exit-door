import { PortalHost } from '@rn-primitives/portal'
import { useFonts } from 'expo-font'
import { Stack, useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import 'react-native-reanimated'
import { AppProviders } from '@/components/app-providers'
import { useCallback, useEffect } from 'react'
import * as SplashScreen from 'expo-splash-screen'
import { Platform, View } from 'react-native'
import { ShareIntentProvider, useShareIntentContext } from 'expo-share-intent'
import * as Notifications from 'expo-notifications'
import { AppSplashController } from '@/components/app-splash-controller'
import { useAuth } from '@/components/auth/auth-provider'
import { useGuest } from '@/hooks/use-guest'
import { C } from '@/constants/theme'
import { extractAddress } from '@/lib/format'
import { configureNotifications } from '@/lib/notify'
import { registerAlarmTask } from '@/lib/background'
import { toast } from '@/utils/toast'

SplashScreen.preventAutoHideAsync()

export default function RootLayout() {
  const [loaded] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
  })

  const onLayoutRootView = useCallback(async () => {
    if (loaded) {
      await SplashScreen.hideAsync()
    }
  }, [loaded])

  useEffect(() => {
    configureNotifications().catch(() => {})
    registerAlarmTask().catch(() => {})
  }, [])

  if (!loaded) {
    return null
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }} onLayout={onLayoutRootView}>
      <ShareIntentProvider options={{ resetOnBackground: false }}>
        <AppProviders>
          <AppSplashController />
          <RootNavigator />
          <IncomingLinks />
          <StatusBar style="light" />
        </AppProviders>
      </ShareIntentProvider>
      <PortalHost />
    </View>
  )
}

function RootNavigator() {
  const { isAuthenticated } = useAuth()
  const guest = useGuest()
  const inside = isAuthenticated || guest
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: C.bg },
        headerStyle: { backgroundColor: C.bg },
        headerTintColor: C.text,
        headerShadowVisible: false,
      }}
    >
      <Stack.Protected guard={inside}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="token/[mint]" options={{ headerShown: true, title: 'Door check' }} />
        <Stack.Screen name="scan" options={{ headerShown: true, title: 'Scan an address' }} />
        <Stack.Screen name="+not-found" />
      </Stack.Protected>
      <Stack.Protected guard={!inside}>
        <Stack.Screen name="sign-in" />
      </Stack.Protected>
    </Stack>
  )
}

// Text shared from another app, and taps on alarm notifications, both land on the door check.
function IncomingLinks() {
  const router = useRouter()
  const { isAuthenticated } = useAuth()
  const guest = useGuest()
  const inside = isAuthenticated || guest
  const { hasShareIntent, shareIntent, resetShareIntent } = useShareIntentContext()

  useEffect(() => {
    if (!hasShareIntent || !inside) return
    const text = `${shareIntent.text ?? ''} ${shareIntent.webUrl ?? ''}`
    const address = extractAddress(text)
    resetShareIntent()
    if (address) {
      router.push({ pathname: '/token/[mint]', params: { mint: address } })
    } else {
      toast('No Solana address found in what was shared.', true)
    }
  }, [hasShareIntent, shareIntent, inside, resetShareIntent, router])

  useEffect(() => {
    if (Platform.OS === 'web') return
    const open = (response: Notifications.NotificationResponse | null) => {
      const data = response?.notification.request.content.data as { mint?: string; amount?: number } | undefined
      if (data?.mint) {
        router.push({ pathname: '/token/[mint]', params: { mint: data.mint, amount: String(data.amount ?? '') } })
      }
    }
    const sub = Notifications.addNotificationResponseReceivedListener(open)
    return () => sub.remove()
  }, [router])

  return null
}
