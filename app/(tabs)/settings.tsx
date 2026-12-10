import { useMobileWallet } from '@wallet-ui/react-native-web3js'
import { useQuery } from '@tanstack/react-query'
import React, { useState } from 'react'
import { Linking, Pressable, TextInput } from 'react-native'
import { useAuth } from '@/components/auth/auth-provider'
import { useCluster } from '@/components/cluster/cluster-provider'
import { Chip } from '@/components/exit/alarm-picker'
import { Attribution, Button, Card, Row, Screen, T } from '@/components/ui/kit'
import { AppConfig } from '@/constants/app-config'
import { C, mono } from '@/constants/theme'
import { guestStore } from '@/hooks/use-guest'
import { extractAddress, FIATS, short } from '@/lib/format'
import { settingsStore, useStore } from '@/lib/store'
import { showError } from '@/utils/show-error'
import { toast } from '@/utils/toast'

export default function SettingsScreen() {
  const { account, disconnect } = useMobileWallet()
  const { isAuthenticated, signIn } = useAuth()
  const { selectedCluster, clusters, setSelectedCluster } = useCluster()
  const settings = useStore(settingsStore)
  const [address, setAddress] = useState('')
  const health = useQuery({
    queryKey: ['health'],
    queryFn: async () => (await fetch(`${AppConfig.api}/api/health`)).json() as Promise<{ source: string; drill: boolean }>,
    staleTime: 300_000,
  })

  function watch() {
    const found = extractAddress(address)
    if (!found) {
      toast('That is not a Solana address.', true)
      return
    }
    settingsStore.set((s) => ({ ...s, watchAddress: found }))
    setAddress('')
    toast('Bags now shows that wallet.')
  }

  return (
    <Screen testID="settings">
      <T size="xl" bold>
        Settings
      </T>

      <Card>
        <T caps tone="faint">
          Wallet
        </T>
        {account ? (
          <>
            <T num testID="connected-address">
              {short(account.address.toString(), 8)}
            </T>
            <Button
              testID="disconnect"
              kind="secondary"
              label="Disconnect"
              onPress={() => {
                guestStore.set({ guest: false })
                disconnect().catch((e) => showError('Could not disconnect', e))
              }}
            />
          </>
        ) : (
          <>
            <T tone="muted" size="sm">
              No wallet connected. You are looking around.
            </T>
            <Button label="Connect wallet" onPress={() => signIn().catch((e) => showError('Could not connect', e))} />
          </>
        )}
      </Card>

      <Card>
        <T caps tone="faint">
          Network for signing
        </T>
        <Row gap={6}>
          {clusters.map((c) => (
            <Chip key={c.id} testID={`cluster-${c.name}`} label={c.name} active={c.id === selectedCluster.id} onPress={() => setSelectedCluster(c)} />
          ))}
        </Row>
        <T tone="muted" size="sm">
          Bags, prices and pools are always read from mainnet. This only sets where transactions go: Devnet for the drill, Mainnet to sell a real bag.
          {isAuthenticated ? ' Your wallet may ask you to connect again after a switch.' : ''}
        </T>
      </Card>

      <Card>
        <T caps tone="faint">
          Currency
        </T>
        <Row gap={6} style={{ flexWrap: 'wrap' }}>
          {FIATS.map((f) => (
            <Chip key={f} testID={`fiat-${f}`} label={f.toUpperCase()} active={settings.fiat === f} onPress={() => settingsStore.set((s) => ({ ...s, fiat: f }))} />
          ))}
        </Row>
      </Card>

      <Card>
        <T caps tone="faint">
          Look at another wallet
        </T>
        <T tone="muted" size="sm">
          {settings.watchAddress ? `Bags is showing ${short(settings.watchAddress, 6)}.` : 'Bags shows your connected wallet. Paste any public address to read it instead.'}
        </T>
        <TextInput
          testID="watch-input"
          value={address}
          onChangeText={setAddress}
          placeholder="Wallet address"
          placeholderTextColor={C.faint}
          autoCapitalize="none"
          autoCorrect={false}
          style={{ backgroundColor: C.bg, borderColor: C.line, borderWidth: 1, borderRadius: 6, color: C.text, fontFamily: mono, fontSize: 13, paddingHorizontal: 12, paddingVertical: 10 }}
        />
        <Row>
          <Button testID="watch-go" kind="secondary" label="Show this wallet" onPress={watch} style={{ flex: 1 }} disabled={!address.trim()} />
          {settings.watchAddress ? <Button kind="ghost" label="Reset" onPress={() => settingsStore.set((s) => ({ ...s, watchAddress: '' }))} /> : null}
        </Row>
      </Card>

      <Card>
        <T caps tone="faint">
          About the numbers
        </T>
        <T tone="muted" size="sm">
          Prices, pool reserves, trades, holders and token authority flags come from the CoinGecko API through a small proxy, so no API key is stored on your phone. Exit values are estimates. The live quote on a token's page and the swap itself come from Jupiter.
        </T>
        {health.data ? (
          <T tone="faint" size="xs">
            Data access: {health.data.source === 'coingecko-pro' ? 'CoinGecko API (paid plan)' : health.data.source === 'coingecko-demo' ? 'CoinGecko API (demo key)' : 'CoinGecko public endpoints'} · Drill relayer {health.data.drill ? 'ready' : 'not configured'}
          </T>
        ) : null}
        <Pressable onPress={() => Linking.openURL(AppConfig.repo).catch(() => {})}>
          <T size="sm" tone="muted" style={{ textDecorationLine: 'underline' }}>
            Source code
          </T>
        </Pressable>
      </Card>
      <Attribution />
    </Screen>
  )
}
