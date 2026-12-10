import { router } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useAuth } from '@/components/auth/auth-provider'
import { Button, ExitBar, T } from '@/components/ui/kit'
import { C } from '@/constants/theme'
import { guestStore } from '@/hooks/use-guest'
import { showError } from '@/utils/show-error'

export default function SignIn() {
  const { signIn } = useAuth()
  const [isSigningIn, setIsSigningIn] = useState(false)

  // Sign-in goes through the wallet, which can decline or fail the request.
  async function handleSignIn() {
    if (isSigningIn) {
      return
    }
    setIsSigningIn(true)
    try {
      await signIn()
      router.replace('/')
    } catch (error) {
      showError('Could not connect', error)
    } finally {
      setIsSigningIn(false)
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg, padding: 24, justifyContent: 'space-between' }}>
      <View style={{ gap: 6, marginTop: 24 }}>
        <T caps tone="green" bold>
          Exit Door
        </T>
        <T size="hero" bold style={{ marginTop: 12 }}>
          Your wallet shows what your tokens are priced at.
        </T>
        <T size="hero" bold tone="green">
          This shows what you could walk out with.
        </T>
      </View>

      <View style={{ gap: 10, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, borderRadius: 6, padding: 16 }}>
        <T caps tone="faint">
          How to read it
        </T>
        <T tone="muted" size="sm">
          The whole bar is a bag at its listed price. The lit part is what the token's pools would pay if you sold all of it now.
        </T>
        <ExitBar paper={100} exit={50} door="shut" height={14} />
        <T tone="muted" size="sm">
          When the lit part shrinks, an alarm on your phone tells you before the door shuts.
        </T>
      </View>

      <View style={{ gap: 12 }}>
        <Button testID="connect" label={isSigningIn ? 'Waiting for your wallet' : 'Connect wallet'} busy={isSigningIn} onPress={() => void handleSignIn()} />
        <Button testID="guest" kind="ghost" label="Look around first" onPress={() => guestStore.set({ guest: true })} />
        <T tone="faint" size="xs" style={{ textAlign: 'center' }}>
          Connecting asks your wallet to sign a sign-in message. It does not move funds.
        </T>
      </View>
    </SafeAreaView>
  )
}
