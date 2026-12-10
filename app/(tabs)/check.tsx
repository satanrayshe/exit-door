import Clipboard from '@react-native-clipboard/clipboard'
import { useQuery } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import React, { useState } from 'react'
import { Pressable, TextInput, View } from 'react-native'
import { Attribution, Button, Card, Row, Screen, T } from '@/components/ui/kit'
import { C, mono } from '@/constants/theme'
import { api, type Trending } from '@/lib/api'
import { age, extractAddress, money, short, signedPct } from '@/lib/format'
import { recentStore, useStore } from '@/lib/store'
import { toast } from '@/utils/toast'

export default function CheckScreen() {
  const router = useRouter()
  const [text, setText] = useState('')
  const recent = useStore(recentStore).list
  const trending = useQuery({ queryKey: ['trending'], queryFn: api.trending, staleTime: 120_000 })

  const go = (mint: string) => router.push({ pathname: '/token/[mint]', params: { mint } })

  const [query, setQuery] = useState('')
  const found = useQuery({ queryKey: ['search', query], queryFn: () => api.search(query), enabled: query.length >= 2, staleTime: 60_000 })

  // An address or link goes straight to the door check. Anything else is searched by name.
  function check(input: string) {
    const address = extractAddress(input)
    if (address) {
      setQuery('')
      go(address)
      return
    }
    const name = input.trim()
    if (name.length < 2) {
      toast('Type a token name, or paste an address or link.', true)
      return
    }
    setQuery(name)
  }

  async function paste() {
    const clip = await Clipboard.getString()
    if (!clip) {
      toast('The clipboard is empty.')
      return
    }
    setText(clip)
    if (extractAddress(clip)) check(clip)
  }

  return (
    <Screen testID="check">
      <T size="xl" bold>
        Check a door before you walk in
      </T>
      <T tone="muted" size="sm">
        Type a name, or paste a token address or a link from GeckoTerminal, DEX Screener, Jupiter, Birdeye or pump.fun. You can also share a link to Exit Door from any app.
      </T>
      <TextInput
        testID="address-input"
        value={text}
        onChangeText={setText}
        placeholder="Name, address or link"
        placeholderTextColor={C.faint}
        autoCapitalize="none"
        autoCorrect={false}
        onSubmitEditing={() => check(text)}
        returnKeyType="search"
        style={{
          backgroundColor: C.surface,
          borderColor: C.line,
          borderWidth: 1,
          borderRadius: 6,
          color: C.text,
          fontFamily: mono,
          fontSize: 13,
          paddingHorizontal: 14,
          paddingVertical: 12,
        }}
      />
      <Row>
        <Button testID="check-go" label="Check" onPress={() => check(text)} style={{ flex: 1 }} disabled={!text.trim()} />
        <Button testID="paste" kind="secondary" label="Paste" onPress={() => void paste()} />
        <Button testID="scan" kind="secondary" label="Scan" onPress={() => router.push('/scan')} />
      </Row>

      {query ? (
        <Card>
          <T caps tone="faint">
            Tokens matching "{query}"
          </T>
          {found.isLoading ? <T tone="muted" size="sm">Searching</T> : null}
          {found.isError ? <T tone="muted" size="sm">{found.error.message}</T> : null}
          {found.data && found.data.tokens.length === 0 ? <T tone="muted" size="sm">Nothing on Solana matches that name.</T> : null}
          {found.data?.tokens.map((t) => <TokenRow key={t.mint} t={t} onPress={() => go(t.mint)} />)}
          <T tone="faint" size="xs">
            Many tokens share a name. Check the address before you trust a result.
          </T>
        </Card>
      ) : null}

      <Pressable onPress={() => go(SKR)} testID="seeker-skr">
        <Card>
          <Row>
            <View style={{ flex: 1 }}>
              <T bold>SKR</T>
              <T size="xs" tone="faint">
                The Seeker token. Check its door.
              </T>
            </View>
            <T tone="green" size="sm" bold>
              Check
            </T>
          </Row>
        </Card>
      </Pressable>

      {recent.length ? (
        <Card>
          <T caps tone="faint">
            Checked recently
          </T>
          <Row gap={6} style={{ flexWrap: 'wrap' }}>
            {recent.map((r) => (
              <Pressable key={r.mint} onPress={() => go(r.mint)} style={{ borderWidth: 1, borderColor: C.line, borderRadius: 4, paddingHorizontal: 10, paddingVertical: 6 }}>
                <T size="sm">{r.symbol}</T>
              </Pressable>
            ))}
          </Row>
        </Card>
      ) : null}

      <Card>
        <T caps tone="faint">
          Trending on Solana right now
        </T>
        {trending.isLoading ? <T tone="muted" size="sm">Loading</T> : null}
        {trending.isError ? <T tone="muted" size="sm">Could not load the trending list.</T> : null}
        {trending.data?.tokens.map((t) => <TokenRow key={t.mint} t={t} onPress={() => go(t.mint)} />)}
      </Card>
      <Attribution />
    </Screen>
  )
}

const SKR = 'SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3'

function TokenRow({ t, onPress }: { t: Trending['tokens'][number]; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} testID={`token-${t.symbol}`} android_ripple={{ color: C.raised }}>
      <Row style={{ paddingVertical: 6 }}>
        <View style={{ flex: 1 }}>
          <T bold numberOfLines={1}>
            {t.symbol}
          </T>
          <T size="xs" tone="faint" num>
            {short(t.mint, 4)} · pool {age(t.createdAt)}
          </T>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <T num size="sm">
            {money(t.liquidityUsd, undefined, true)} in pool
          </T>
          <T num size="xs" tone={(t.change24hPct ?? 0) < 0 ? 'red' : 'green'}>
            {signedPct(t.change24hPct)} 24h
          </T>
        </View>
      </Row>
    </Pressable>
  )
}
