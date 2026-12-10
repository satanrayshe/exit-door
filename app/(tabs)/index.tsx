import { useQuery } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import React, { useState } from 'react'
import { Pressable, View } from 'react-native'
import { useAuth } from '@/components/auth/auth-provider'
import { Attribution, Button, Card, DoorChip, ExitBar, Loading, Notice, Row, Screen, Spacer, T, TokenIcon } from '@/components/ui/kit'
import { C, DOOR } from '@/constants/theme'
import { useWalletView } from '@/hooks/use-wallet-view'
import { api, type Bag, type Fiat } from '@/lib/api'
import { money, pct, qty, short } from '@/lib/format'
import { settingsStore } from '@/lib/store'
import { showError } from '@/utils/show-error'

export default function BagsScreen() {
  const { viewing, connected, isOwn, fiat } = useWalletView()
  const { isAuthenticated, signIn } = useAuth()
  const router = useRouter()
  const [showUnpriced, setShowUnpriced] = useState(false)
  const [loadingSample, setLoadingSample] = useState(false)

  const bags = useQuery({
    queryKey: ['bags', viewing, fiat],
    queryFn: () => api.bags(viewing as string, fiat),
    enabled: Boolean(viewing),
    staleTime: 20_000,
    refetchInterval: 60_000,
  })

  async function loadSample() {
    setLoadingSample(true)
    try {
      const sample = await api.sample()
      settingsStore.set((s) => ({ ...s, watchAddress: sample.address }))
    } catch (e) {
      showError('Could not load a sample wallet', e)
    } finally {
      setLoadingSample(false)
    }
  }

  const open = (b: Bag) =>
    router.push({
      pathname: '/token/[mint]',
      params: { mint: b.mint, amount: String(b.amount), raw: b.raw ?? '', usd: String(b.paperUsd), own: isOwn ? '1' : '' },
    })

  if (!viewing) {
    return (
      <Screen testID="bags-empty">
        <T size="xl" bold>
          Bags
        </T>
        <Notice title="No wallet to look at yet" body="Connect your wallet to see what your tokens would fetch if you sold them now. Or load a sample wallet to see how it reads." />
        {!isAuthenticated ? <Button label="Connect wallet" onPress={() => signIn().catch((e) => showError('Could not connect', e))} /> : null}
        <Button testID="load-sample" kind="secondary" label="Load a sample wallet" busy={loadingSample} onPress={() => void loadSample()} />
      </Screen>
    )
  }

  const data = bags.data
  const f: Fiat = data?.fiat ?? { code: 'usd', perUsd: 1 }
  const priced = data?.bags.filter((b) => b.priced && b.paperUsd >= 0.01) ?? []
  const unpriced = data?.bags.filter((b) => !b.priced) ?? []
  const worst = [...priced].sort((a, b) => b.haircutUsd - a.haircutUsd)[0]

  return (
    <Screen onRefresh={() => void bags.refetch()} refreshing={bags.isRefetching} testID="bags">
      <Row>
        <T size="xl" bold>
          Bags
        </T>
        <Spacer />
        <T tone="faint" size="sm" num>
          {isOwn ? 'your wallet' : 'viewing'} {short(viewing)}
        </T>
      </Row>

      {!isOwn ? (
        <Row style={{ backgroundColor: C.amberDim, borderRadius: 6, padding: 10 }}>
          <T size="sm" style={{ flex: 1 }}>
            This is not your wallet. You are viewing a public address.
          </T>
          {connected ? (
            <Pressable testID="back-to-mine" onPress={() => settingsStore.set((s) => ({ ...s, watchAddress: '' }))}>
              <T size="sm" bold tone="amber">
                Back to mine
              </T>
            </Pressable>
          ) : null}
        </Row>
      ) : null}

      {bags.isLoading ? <Loading label="Reading the wallet and its pools" /> : null}
      {bags.isError ? (
        <Notice title="Could not load this wallet" body={bags.error.message} tone="red">
          <Button kind="secondary" label="Try again" onPress={() => void bags.refetch()} />
        </Notice>
      ) : null}

      {data ? (
        <>
          <Card>
            <Row style={{ alignItems: 'flex-start' }}>
              <View style={{ flex: 1, gap: 2 }}>
                <T caps tone="faint">
                  On paper
                </T>
                <T num size="xl" tone="muted" testID="total-paper">
                  {money(data.totals.paperUsd, f)}
                </T>
              </View>
              <View style={{ flex: 1, gap: 2, alignItems: 'flex-end' }}>
                <T caps tone="faint">
                  If you sold now
                </T>
                <T num size="xl" bold testID="total-exit">
                  {money(data.totals.exitUsd, f)}
                </T>
              </View>
            </Row>
            <ExitBar paper={data.totals.paperUsd} exit={data.totals.exitUsd} door={data.totals.haircutPct < 2 ? 'open' : data.totals.haircutPct < 10 ? 'narrowing' : 'shut'} />
            {data.totals.paperUsd > 0 ? (
              <T tone="muted" size="sm">
                {money(data.totals.haircutUsd, f)} ({pct(data.totals.haircutPct)}) of the listed value is not there to take. Selling moves the price against you.
              </T>
            ) : (
              <T tone="muted" size="sm">
                This wallet holds nothing that has a pool on mainnet.
              </T>
            )}
          </Card>

          {priced.length === 0 ? (
            <Notice
              title={isOwn ? 'Your wallet has no mainnet tokens' : 'Nothing to show for this wallet'}
              body="A new or devnet wallet is empty on mainnet. Load a sample wallet to see how Exit Door reads real bags, or run the drill to try the signing flow."
            >
              <Button testID="load-sample" kind="secondary" label="Load a sample wallet" busy={loadingSample} onPress={() => void loadSample()} />
            </Notice>
          ) : null}

          {worst && worst.haircutPct >= 5 ? (
            <Pressable onPress={() => open(worst)} testID="worst-bag">
              <Card tone={worst.haircutPct >= 30 ? 'red' : 'amber'}>
                <T caps tone={worst.haircutPct >= 30 ? 'red' : 'amber'} bold>
                  Hardest to get out of
                </T>
                <T>
                  <T bold>{worst.symbol}</T> is listed at {money(worst.paperUsd, f)}. Its pools would pay about{' '}
                  <T bold>{money(worst.exitUsd, f)}</T> for all of it.
                </T>
              </Card>
            </Pressable>
          ) : null}

          {priced.map((b) => (
            <BagRow key={b.mint} bag={b} fiat={f} onPress={() => open(b)} />
          ))}

          {unpriced.length ? (
            <Pressable onPress={() => setShowUnpriced((v) => !v)}>
              <Card>
                <Row>
                  <T tone="muted" size="sm" style={{ flex: 1 }}>
                    {unpriced.length} token{unpriced.length === 1 ? ' has' : 's have'} no pool with liquidity. They cannot be sold on a DEX.
                  </T>
                  <T tone="faint" size="sm">
                    {showUnpriced ? 'Hide' : 'Show'}
                  </T>
                </Row>
                {showUnpriced
                  ? unpriced.map((b) => (
                      <Row key={b.mint}>
                        <T size="sm" tone="muted" style={{ flex: 1 }} numberOfLines={1}>
                          {b.symbol}
                        </T>
                        <T size="sm" tone="faint" num>
                          {qty(b.amount)}
                        </T>
                      </Row>
                    ))
                  : null}
              </Card>
            </Pressable>
          ) : null}

          {data.skipped ? (
            <T tone="faint" size="xs">
              {data.skipped} more tokens were not priced. Only the first 120 are read.
            </T>
          ) : null}
          <T tone="faint" size="xs" style={{ textAlign: 'center' }}>
            Exit values are estimates from pool reserves, treating a token's pools as one constant-product pool with a 0.3% fee. Open a token for a live route quote.
          </T>
          <Attribution text={data.attribution.text} url={data.attribution.url} />
        </>
      ) : null}
    </Screen>
  )
}

function BagRow({ bag, fiat, onPress }: { bag: Bag; fiat: Fiat; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} testID={`bag-${bag.symbol}`} android_ripple={{ color: C.raised }}>
      <View style={{ gap: 8, paddingVertical: 6 }}>
        <Row>
          <TokenIcon uri={bag.image} symbol={bag.symbol} />
          <View style={{ flex: 1, gap: 2 }}>
            <Row gap={8}>
              <T bold numberOfLines={1} style={{ flexShrink: 1 }}>
                {bag.symbol}
              </T>
              <DoorChip door={bag.door} small />
            </Row>
            <T tone="faint" size="xs" num>
              {qty(bag.amount)} · listed {money(bag.paperUsd, fiat)}
            </T>
          </View>
          <View style={{ alignItems: 'flex-end', gap: 2 }}>
            <T num bold>
              {money(bag.exitUsd, fiat)}
            </T>
            <T num size="xs" style={{ color: DOOR[bag.door].color }}>
              -{pct(bag.haircutPct)}
            </T>
          </View>
        </Row>
        {bag.haircutPct >= 2 ? <ExitBar paper={bag.paperUsd} exit={bag.exitUsd} door={bag.door} height={4} /> : null}
      </View>
    </Pressable>
  )
}
