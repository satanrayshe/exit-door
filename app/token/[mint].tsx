import { VersionedTransaction } from '@solana/web3.js'
import { useQuery } from '@tanstack/react-query'
import { useMobileWallet } from '@wallet-ui/react-native-web3js'
import { Stack, useLocalSearchParams, useRouter } from 'expo-router'
import { toUint8Array } from 'js-base64'
import React, { useEffect, useMemo, useState } from 'react'
import { Alert, Linking, Pressable, View } from 'react-native'
import { AlarmPicker, Chip } from '@/components/exit/alarm-picker'
import { useCluster } from '@/components/cluster/cluster-provider'
import { ClusterNetwork } from '@/components/cluster/cluster-network'
import { Sparkline } from '@/components/exit/sparkline'
import { Attribution, Button, Card, Divider, DoorChip, ExitBar, Loading, Notice, Row, Screen, Spacer, Stat, T, TokenIcon } from '@/components/ui/kit'
import { C, DOOR } from '@/constants/theme'
import { useWalletView } from '@/hooks/use-wallet-view'
import { api, type Bag, type DoorResponse, type Fiat } from '@/lib/api'
import { age, money, pct, qty, short, signedPct } from '@/lib/format'
import { rememberCheck } from '@/lib/store'
import { formatError } from '@/utils/format-error'

const USD_SIZES = [100, 500, 2000, 10000]

// Round sizes in the display currency: 100 USD becomes 10,000 INR rather than 9,276.53.
function sizesFor(fiat: Fiat): { label: string; usd: number }[] {
  const scale = fiat.code === 'usd' ? 1 : 10 ** Math.round(Math.log10(fiat.perUsd))
  return USD_SIZES.map((s) => ({ usd: (s * scale) / fiat.perUsd, label: money((s * scale) / fiat.perUsd, fiat, true).replace(/\.0+(?=[KMB]?$)/, '') }))
}

export default function TokenScreen() {
  const params = useLocalSearchParams<{ mint: string; amount?: string; raw?: string; usd?: string; own?: string }>()
  const mint = params.mint
  const heldAmount = Number(params.amount) > 0 ? Number(params.amount) : null
  const { fiat, connected } = useWalletView()
  const [sizeUsd, setSizeUsd] = useState<number | null>(Number(params.usd) > 0 ? Number(params.usd) : null)
  const [pickingAlarm, setPickingAlarm] = useState(false)
  const usd = sizeUsd ?? 500

  const door = useQuery({
    queryKey: ['door', mint, Math.round(usd * 100), fiat],
    queryFn: () => api.door(mint, usd, fiat),
    staleTime: 20_000,
    placeholderData: (prev) => prev,
    retry: 1,
  })
  const d = door.data
  const symbol = d?.token.symbol

  useEffect(() => {
    if (symbol) rememberCheck(mint, symbol)
  }, [mint, symbol])

  const quote = useQuery({
    queryKey: ['quote', mint, params.raw],
    queryFn: () => api.quote(mint, params.raw as string),
    enabled: Boolean(heldAmount && params.raw),
    staleTime: 15_000,
  })

  const f: Fiat = d?.fiat ?? { code: 'usd', perUsd: 1 }
  const sizes = useMemo(() => sizesFor(f), [f.code, f.perUsd]) // eslint-disable-line react-hooks/exhaustive-deps

  if (door.isLoading) {
    return (
      <Screen edges={[]}>
        <Loading label="Measuring the door" />
      </Screen>
    )
  }
  if (door.isError || !d) {
    return (
      <Screen edges={[]}>
        <Notice title="Could not check this token" body={door.error?.message ?? 'No data.'} tone="red">
          <Button kind="secondary" label="Try again" onPress={() => void door.refetch()} />
        </Notice>
      </Screen>
    )
  }

  const t = d.token
  const amount = heldAmount ?? (t.priceUsd ? usd / t.priceUsd : 0)
  const asBag: Bag = {
    mint,
    symbol: t.symbol,
    name: t.name,
    image: t.image,
    amount,
    raw: params.raw || null,
    decimals: t.decimals,
    priced: t.priceUsd !== null && t.liquidityUsd > 0,
    priceUsd: t.priceUsd,
    change24hPct: t.change24hPct,
    paperUsd: d.size.usd,
    liquidityUsd: t.liquidityUsd,
    exitUsd: d.size.exitUsd,
    haircutUsd: d.size.haircutUsd,
    haircutPct: d.size.haircutPct,
    doorWidthUsd: d.doorWidthUsd,
    door: d.size.door,
    topPool: null,
  }
  const doorColor = DOOR[d.size.door].color

  return (
    <Screen edges={[]} onRefresh={() => void door.refetch()} refreshing={door.isRefetching} testID="token">
      <Stack.Screen options={{ title: `${t.symbol} door check` }} />
      <Row>
        <TokenIcon uri={t.image} symbol={t.symbol} size={44} />
        <View style={{ flex: 1 }}>
          <T size="lg" bold numberOfLines={1}>
            {t.name}
          </T>
          <T tone="faint" size="xs" num>
            {t.symbol} · {short(mint, 5)}
          </T>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <T num bold>
            {money(t.priceUsd, f)}
          </T>
          <T num size="xs" tone={(t.change24hPct ?? 0) < 0 ? 'red' : 'green'}>
            {signedPct(t.change24hPct)} 24h
          </T>
        </View>
      </Row>

      <Card tone={d.size.door === 'open' ? undefined : d.size.door === 'shut' || d.size.door === 'none' ? 'red' : 'amber'}>
        <Row>
          <T caps tone="faint">
            {heldAmount ? `Your bag · ${qty(heldAmount)} ${t.symbol}` : 'If you held this much'}
          </T>
          <Spacer />
          <DoorChip door={d.size.door} />
        </Row>
        <Row style={{ alignItems: 'flex-end' }}>
          <View style={{ flex: 1, gap: 2 }}>
            <T caps tone="faint">
              Listed at
            </T>
            <T num size="lg" tone="muted">
              {money(d.size.usd, f)}
            </T>
          </View>
          <View style={{ flex: 1.3, gap: 2, alignItems: 'flex-end' }}>
            <T caps tone="faint">
              Comes out as
            </T>
            <T num size="xl" bold style={{ color: doorColor }} testID="exit-value">
              {money(d.size.exitUsd, f)}
            </T>
          </View>
        </Row>
        <ExitBar paper={d.size.usd} exit={d.size.exitUsd} door={d.size.door} height={12} />
        <T size="sm" tone="muted">
          {d.size.door === 'none'
            ? 'No pool with liquidity was found, so there is nowhere to sell it.'
            : `Selling it all at once would lose about ${money(d.size.haircutUsd, f)} (${pct(d.size.haircutPct)}) to price impact and fees.`}
        </T>
        {!heldAmount ? (
          <Row gap={6} style={{ flexWrap: 'wrap' }}>
            {sizes.map((s) => (
              <Chip key={s.label} label={s.label} active={Math.abs(s.usd - usd) / s.usd < 0.01} onPress={() => setSizeUsd(s.usd)} />
            ))}
          </Row>
        ) : null}
        {quote.data ? (
          <>
            <Divider />
            {quote.data.outUsd !== null ? (
              <T size="sm" tone="muted">
                Live route quote right now: <T size="sm" bold num>{money(quote.data.outUsd, f)}</T>
                {quote.data.route?.length ? ` through ${[...new Set(quote.data.route)].slice(0, 3).join(', ')}` : ''} (Jupiter).
              </T>
            ) : (
              <T size="sm" tone="amber">
                Jupiter found no route to sell this amount right now.
              </T>
            )}
          </>
        ) : null}
      </Card>

      <Card>
        <Row>
          <Stat label="In the pools" value={money(t.liquidityUsd, f, true)} />
          <Stat label="Door width" value={money(d.doorWidthUsd, f, true)} align="right" />
        </Row>
        <T size="sm" tone="muted">
          About {money(d.doorWidthUsd, f, true)} can leave in one sale before the loss passes 10%. {d.poolCount} pool{d.poolCount === 1 ? '' : 's'} found.
        </T>
        {d.candles.length > 2 ? (
          <>
            <Sparkline values={d.candles.map((c) => c.close)} color={(t.change24hPct ?? 0) < 0 ? C.red : C.green} />
            <T size="xs" tone="faint">
              Price, last {d.candles.length} hours{t.fromDayHighPct !== null && t.fromDayHighPct < -1 ? ` · ${pct(-t.fromDayHighPct)} below the 24h high` : ''}
            </T>
          </>
        ) : null}
      </Card>

      <Card>
        <T caps tone="faint">
          What could shut the door
        </T>
        {d.flags.map((flag) => (
          <Row key={flag.title} style={{ alignItems: 'flex-start' }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, marginTop: 7, backgroundColor: flag.level === 'good' ? C.green : flag.level === 'warn' ? C.amber : C.red }} />
            <View style={{ flex: 1 }}>
              <T bold size="sm">
                {flag.title}
              </T>
              <T size="sm" tone="muted">
                {flag.detail}
              </T>
            </View>
          </Row>
        ))}
        {d.flow ? (
          <T size="xs" tone="faint">
            Last {d.flow.windowMinutes} min in the main pool: {money(d.flow.buyUsd, f, true)} bought, {money(d.flow.sellUsd, f, true)} sold across {d.flow.trades} trades.
          </T>
        ) : null}
      </Card>

      {d.pools.length ? (
        <Card>
          <T caps tone="faint">
            Where it can be sold
          </T>
          {d.pools.map((p) => (
            <Row key={p.address}>
              <View style={{ flex: 1 }}>
                <T size="sm" bold numberOfLines={1}>
                  {p.name}
                </T>
                <T size="xs" tone="faint">
                  {p.dex ?? 'dex'} · {age(p.createdAt)}
                </T>
              </View>
              <T num size="sm">
                {money(p.liquidityUsd, f, true)}
              </T>
            </Row>
          ))}
        </Card>
      ) : null}

      {pickingAlarm ? (
        <AlarmPicker bag={asBag} onDone={() => setPickingAlarm(false)} />
      ) : (
        <Button testID="set-alarm" kind="secondary" label="Set an alarm on this door" onPress={() => setPickingAlarm(true)} />
      )}

      {heldAmount && params.raw && params.own && connected ? <ExitNow data={d} raw={params.raw} owner={connected} fiat={f} /> : null}

      <Pressable onPress={() => Linking.openURL(`https://www.geckoterminal.com/solana/tokens/${mint}`).catch(() => {})}>
        <T size="sm" tone="muted" style={{ textAlign: 'center', textDecorationLine: 'underline' }}>
          Open on GeckoTerminal
        </T>
      </Pressable>
      <Attribution text={d.attribution.text} url={d.attribution.url} />
    </Screen>
  )
}

// The real exit: a swap of the whole bag to USDC, built by Jupiter and signed in the wallet.
function ExitNow({ data, raw, owner, fiat }: { data: DoorResponse; raw: string; owner: string; fiat: Fiat }) {
  const { selectedCluster } = useCluster()
  const { connection, signAndSendTransaction } = useMobileWallet()
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ signature?: string; error?: string } | null>(null)
  const onMainnet = selectedCluster.network === ClusterNetwork.Mainnet

  async function exit() {
    setBusy(true)
    setResult(null)
    try {
      const built = await api.swap(owner, data.token.mint, raw, 100)
      const tx = VersionedTransaction.deserialize(toUint8Array(built.transaction))
      const { context } = await connection.getLatestBlockhashAndContext()
      const signature = await signAndSendTransaction(tx, context.slot)
      setResult({ signature: String(signature) })
    } catch (e) {
      setResult({ error: formatError(e) })
    } finally {
      setBusy(false)
    }
  }

  if (!onMainnet) {
    return (
      <Notice title="Selling for real needs Mainnet" body="The app is set to Devnet, where nothing real can be sold. Rehearse the exit in the Drill tab, or switch the network in Settings to sell this bag.">
        <Row>
          <Button kind="secondary" label="Open the drill" onPress={() => router.push('/drill')} style={{ flex: 1 }} />
          <Button kind="ghost" label="Settings" onPress={() => router.push('/settings')} />
        </Row>
      </Notice>
    )
  }

  return (
    <Card tone="red">
      <T bold>Exit this bag</T>
      <T size="sm" tone="muted">
        Swaps all of your {data.token.symbol} to USDC through Jupiter with 1% slippage. Your wallet shows the transaction before you approve it.
      </T>
      <Button
        testID="exit-now"
        kind="danger"
        label={`Sell all for about ${money(data.size.exitUsd, fiat)}`}
        busy={busy}
        onPress={() =>
          Alert.alert('Sell the whole bag?', `This sells all of your ${data.token.symbol} for USDC on mainnet. It cannot be undone.`, [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Continue to wallet', style: 'destructive', onPress: () => void exit() },
          ])
        }
      />
      {result?.signature ? (
        <Pressable onPress={() => Linking.openURL(`https://solscan.io/tx/${result.signature}`).catch(() => {})}>
          <T size="sm" tone="green">
            Sent. Transaction {short(result.signature, 6)}. Tap to view.
          </T>
        </Pressable>
      ) : null}
      {result?.error ? (
        <T size="sm" tone="red">
          {result.error}
        </T>
      ) : null}
    </Card>
  )
}
