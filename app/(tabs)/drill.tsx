import { Transaction } from '@solana/web3.js'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useMobileWallet } from '@wallet-ui/react-native-web3js'
import { fromUint8Array, toUint8Array } from 'js-base64'
import React, { useState } from 'react'
import { Linking, Pressable, View } from 'react-native'
import { useAuth } from '@/components/auth/auth-provider'
import { ClusterNetwork } from '@/components/cluster/cluster-network'
import { useCluster } from '@/components/cluster/cluster-provider'
import { Button, Card, Notice, Row, Screen, Spacer, T } from '@/components/ui/kit'
import { C } from '@/constants/theme'
import { api } from '@/lib/api'
import { ago, qty, short } from '@/lib/format'
import { drillStore, useStore } from '@/lib/store'
import { formatError } from '@/utils/format-error'
import { showError } from '@/utils/show-error'

type Step = 'idle' | 'bag' | 'build' | 'sign' | 'send'

const STEP_LABEL: Record<Step, string> = {
  idle: '',
  bag: 'Putting a test bag in your wallet',
  build: 'Building the exit transaction',
  sign: 'Waiting for your wallet to sign',
  send: 'Sending and confirming on devnet',
}

export default function DrillScreen() {
  const { account, signTransaction } = useMobileWallet()
  const { isAuthenticated, signIn } = useAuth()
  const { selectedCluster, clusters, setSelectedCluster } = useCluster()
  const client = useQueryClient()
  const runs = useStore(drillStore).runs
  const owner = account?.address.toString() ?? null
  const [step, setStep] = useState<Step>('idle')
  const [error, setError] = useState<string | null>(null)
  const onDevnet = selectedCluster.network === ClusterNetwork.Devnet

  const state = useQuery({
    queryKey: ['drill', owner],
    queryFn: () => api.drill(owner as string),
    enabled: Boolean(owner),
    staleTime: 5_000,
  })
  const balance = state.data?.balance ?? 0

  async function getBag() {
    if (!owner) return
    setError(null)
    setStep('bag')
    try {
      await api.drillStart(owner)
      await client.invalidateQueries({ queryKey: ['drill', owner] })
    } catch (e) {
      setError(formatError(e))
    } finally {
      setStep('idle')
    }
  }

  async function runExit() {
    if (!owner) return
    setError(null)
    const started = Date.now()
    try {
      setStep('build')
      const built = await api.drillBuild(owner, `Exit Door drill: sold ${balance} DRILL back to the pool`)
      const tx = Transaction.from(toUint8Array(built.transaction))
      setStep('sign')
      const signed = await signTransaction(tx)
      setStep('send')
      const wire = fromUint8Array(new Uint8Array(signed.serialize({ requireAllSignatures: false, verifySignatures: false })))
      const sent = await api.drillSend(wire)
      drillStore.set((s) => ({
        runs: [{ signature: sent.signature, amount: built.amount, at: Date.now(), seconds: (Date.now() - started) / 1000 }, ...s.runs].slice(0, 10),
      }))
      await client.invalidateQueries({ queryKey: ['drill', owner] })
    } catch (e) {
      setError(formatError(e))
    } finally {
      setStep('idle')
    }
  }

  const busy = step !== 'idle'
  const last = runs[0]

  return (
    <Screen testID="drill" onRefresh={owner ? () => void state.refetch() : undefined} refreshing={state.isRefetching}>
      <T size="xl" bold>
        Fire drill
      </T>
      <T tone="muted" size="sm">
        Rehearse the exit before you need it. The drill puts a test bag in your wallet on devnet, then you sell it back with one signature. Nothing real is sold and you need no SOL: the fee is paid for you.
      </T>

      {!isAuthenticated ? (
        <Notice title="Connect a wallet to run the drill" body="The drill is about your wallet's signing flow, so it needs one.">
          <Button testID="drill-connect" label="Connect wallet" onPress={() => signIn().catch((e) => showError('Could not connect', e))} />
        </Notice>
      ) : !onDevnet ? (
        <Notice title="The drill runs on Devnet" body="The app is set to Mainnet. Switch to Devnet to rehearse." tone="amber">
          <Button label="Switch to Devnet" onPress={() => setSelectedCluster(clusters.find((c) => c.network === ClusterNetwork.Devnet)!)} />
        </Notice>
      ) : (
        <>
          <Card>
            <Row>
              <T caps tone="faint">
                Step 1 · Test bag
              </T>
              <Spacer />
              <T num size="sm" tone={balance > 0 ? 'green' : 'faint'} testID="drill-balance">
                {qty(balance)} DRILL
              </T>
            </Row>
            <T size="sm" tone="muted">
              DRILL is a devnet test token with no value. Wallet {short(owner ?? '', 4)}.
            </T>
            <Button testID="drill-get-bag" kind={balance > 0 ? 'secondary' : 'primary'} label={balance > 0 ? 'Bag is ready' : 'Get a test bag'} disabled={balance > 0 || busy} busy={step === 'bag'} onPress={() => void getBag()} />
          </Card>

          <Card tone={balance > 0 ? 'green' : undefined}>
            <T caps tone="faint">
              Step 2 · Exit
            </T>
            <T size="sm" tone="muted">
              Your wallet opens and shows one transaction: all of your DRILL goes back to the drill pool. Approve it and the app sends it and waits for confirmation.
            </T>
            <Button testID="drill-exit" label="Exit the test bag" disabled={!(balance > 0) || busy} busy={busy && step !== 'bag'} onPress={() => void runExit()} />
            {busy ? (
              <T size="sm" tone="amber" testID="drill-step">
                {STEP_LABEL[step]}
              </T>
            ) : null}
          </Card>
        </>
      )}

      {error ? <Notice title="The drill stopped" body={error} tone="red" /> : null}

      {last ? (
        <Card tone="green">
          <T caps tone="green" bold testID="drill-done">
            Exit confirmed
          </T>
          <T>
            From your tap to a confirmed transaction took <T bold num>{last.seconds.toFixed(1)} s</T>, including the time in your wallet.
          </T>
          <T size="sm" tone="muted">
            That is how long your real exit needs. A pool can lose most of its liquidity in less, which is what the alarms are for.
          </T>
          <Pressable onPress={() => Linking.openURL(`https://explorer.solana.com/tx/${last.signature}?cluster=devnet`).catch(() => {})}>
            <T size="sm" num style={{ color: C.green, textDecorationLine: 'underline' }} testID="drill-signature">
              {short(last.signature, 10)} on Solana Explorer
            </T>
          </Pressable>
        </Card>
      ) : null}

      {runs.length > 1 ? (
        <Card>
          <T caps tone="faint">
            Earlier drills
          </T>
          {runs.slice(1).map((r) => (
            <Row key={r.signature}>
              <T size="sm" tone="muted" style={{ flex: 1 }}>
                {ago(r.at)}
              </T>
              <T size="sm" num>
                {r.seconds.toFixed(1)} s
              </T>
            </Row>
          ))}
        </Card>
      ) : null}
      <View />
    </Screen>
  )
}
