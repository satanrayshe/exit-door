import { createContext, type PropsWithChildren, use, useMemo } from 'react'
import { SignInOutput, useMobileWallet } from '@wallet-ui/react-native-web3js'
import { AppConfig } from '@/constants/app-config'
import { useMutation } from '@tanstack/react-query'

export interface AuthState {
  isAuthenticated: boolean
  signIn: () => Promise<SignInOutput | undefined>
  signOut: () => Promise<void>
}

const Context = createContext<AuthState>({} as AuthState)

export function useAuth() {
  const value = use(Context)
  if (!value) {
    throw new Error('useAuth must be wrapped in a <AuthProvider />')
  }

  return value
}

function useSignInMutation() {
  const { signIn } = useMobileWallet()

  return useMutation({
    mutationFn: async () =>
      await signIn({
        domain: AppConfig.domain,
        uri: AppConfig.uri,
        statement: 'Sign in to Exit Door. This proves you own the wallet and moves no funds.',
      }),
  })
}

// A wallet that declines is final. Anything else may be a wallet without Sign in with Solana.
function wasDeclined(error: unknown): boolean {
  const text = `${(error as { code?: unknown })?.code ?? ''} ${error instanceof Error ? error.message : String(error)}`.toLowerCase()
  return /declin|reject|cancel|denied|not authorized|authorization_failed|authorization failed/.test(text)
}

export function AuthProvider({ children }: PropsWithChildren) {
  const { accounts, connect, disconnect } = useMobileWallet()
  const signInMutation = useSignInMutation()

  const value: AuthState = useMemo(
    () => ({
      // Sign in with Solana first. Wallets that do not support it get a plain authorization instead.
      signIn: async () => {
        try {
          return await signInMutation.mutateAsync()
        } catch (error) {
          if (wasDeclined(error)) throw error
          await connect()
          return undefined
        }
      },
      signOut: async () => await disconnect(),
      isAuthenticated: (accounts?.length ?? 0) > 0,
      isLoading: signInMutation.isPending,
    }),
    [accounts, connect, disconnect, signInMutation],
  )

  return <Context value={value}>{children}</Context>
}
