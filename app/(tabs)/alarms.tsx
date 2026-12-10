import React, { useState } from 'react'
import { Pressable, View } from 'react-native'
import { useRouter } from 'expo-router'
import { Button, Card, Notice, Row, Screen, Spacer, T } from '@/components/ui/kit'
import { describe, KIND_LABEL, rearmAlarm, removeAlarm, runAlarmCheck } from '@/lib/alarms'
import { ago, pct } from '@/lib/format'
import { type Alarm, alarmsStore, useStore } from '@/lib/store'
import { showError } from '@/utils/show-error'
import { toast } from '@/utils/toast'

function reading(a: Alarm): string {
  if (a.lastValue === null) return 'Not checked yet'
  if (a.kind === 'haircut') return `Haircut now ${pct(a.lastValue)}`
  return a.lastValue > 0 ? `Down ${pct(a.lastValue)} since set` : `Up ${pct(-a.lastValue)} since set`
}

export default function AlarmsScreen() {
  const { list, lastRunAt, lastRunSource } = useStore(alarmsStore)
  const [checking, setChecking] = useState(false)
  const router = useRouter()

  async function checkNow() {
    setChecking(true)
    try {
      const r = await runAlarmCheck('manual')
      toast(r.checked === 0 ? 'No armed alarms to check.' : r.fired.length ? `${r.fired.length} alarm${r.fired.length === 1 ? '' : 's'} fired.` : `Checked ${r.checked}. All doors are holding.`)
    } catch (e) {
      showError('Could not check', e)
    } finally {
      setChecking(false)
    }
  }

  return (
    <Screen testID="alarms">
      <T size="xl" bold>
        Alarms
      </T>
      <T tone="muted" size="sm">
        Your phone checks these in the background, about every 15 minutes when Android allows it, and sounds a high-priority notification when one trips.
      </T>
      <Row>
        <Button testID="check-now" label="Check now" busy={checking} onPress={() => void checkNow()} style={{ flex: 1 }} />
      </Row>
      <T tone="faint" size="xs">
        Last check: {ago(lastRunAt)}
        {lastRunAt && lastRunSource ? ` (${lastRunSource === 'background' ? 'in the background' : 'by you'})` : ''}
      </T>

      {list.length === 0 ? (
        <Notice title="No alarms yet" body="Open any token from Bags or Check and tap 'Set an alarm on this door'." />
      ) : null}

      {list.map((a) => (
        <Card key={a.id} tone={a.firedAt ? 'red' : undefined}>
          <Row>
            <Pressable style={{ flex: 1 }} onPress={() => router.push({ pathname: '/token/[mint]', params: { mint: a.mint } })}>
              <T bold>
                {a.symbol} <T tone="faint" size="sm">· {KIND_LABEL[a.kind]}</T>
              </T>
            </Pressable>
            <Spacer />
            <T caps bold tone={a.firedAt ? 'red' : 'green'}>
              {a.firedAt ? 'Fired' : 'Armed'}
            </T>
          </Row>
          <T size="sm" tone="muted">
            {describe(a)}
          </T>
          <View>
            <T size="sm" num testID={`alarm-reading-${a.symbol}`}>
              {reading(a)}
            </T>
            <T size="xs" tone="faint">
              {a.firedAt ? `Fired ${ago(a.firedAt)}` : `Checked ${ago(a.lastCheckedAt)}`}
            </T>
          </View>
          <Row>
            {a.firedAt ? <Button kind="secondary" label="Arm again" onPress={() => rearmAlarm(a.id)} style={{ flex: 1 }} /> : null}
            <Button kind="ghost" label="Remove" onPress={() => removeAlarm(a.id)} style={{ flex: a.firedAt ? undefined : 1 }} />
          </Row>
        </Card>
      ))}
    </Screen>
  )
}
