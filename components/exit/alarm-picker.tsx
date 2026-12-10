import React, { useState } from 'react'
import { Pressable, View } from 'react-native'
import { Button, Card, Row, T } from '@/components/ui/kit'
import { C } from '@/constants/theme'
import { KIND_LABEL, newAlarm } from '@/lib/alarms'
import type { Bag } from '@/lib/api'
import { notificationsAllowed } from '@/lib/notify'
import { type AlarmKind, alarmsStore } from '@/lib/store'
import { toast } from '@/utils/toast'

const OPTIONS: Record<AlarmKind, number[]> = {
  haircut: [5, 10, 25, 50],
  liquidity: [10, 25, 50],
  price: [10, 25, 50],
}

const HINT: Record<AlarmKind, string> = {
  haircut: 'Fires when selling this bag would lose at least this much.',
  liquidity: 'Fires when the pools hold this much less than they do now.',
  price: 'Fires when the price is this far below where it is now.',
}

export function AlarmPicker({ bag, onDone }: { bag: Bag; onDone: () => void }) {
  const [kind, setKind] = useState<AlarmKind>('haircut')
  const [threshold, setThreshold] = useState(10)

  async function save() {
    const allowed = await notificationsAllowed(true)
    alarmsStore.set((s) => ({ ...s, list: [newAlarm({ bag, kind, threshold }), ...s.list] }))
    toast(allowed ? `Alarm set for ${bag.symbol}` : 'Alarm saved. Allow notifications to be woken by it.', !allowed)
    onDone()
  }

  return (
    <Card>
      <T bold>Alarm for {bag.symbol}</T>
      <Row gap={6} style={{ flexWrap: 'wrap' }}>
        {(Object.keys(OPTIONS) as AlarmKind[]).map((k) => (
          <Chip
            key={k}
            testID={`alarm-kind-${k}`}
            label={KIND_LABEL[k]}
            active={k === kind}
            onPress={() => {
              setKind(k)
              setThreshold(OPTIONS[k][1])
            }}
          />
        ))}
      </Row>
      <T tone="muted" size="sm">
        {HINT[kind]}
      </T>
      <Row gap={6}>
        {OPTIONS[kind].map((n) => (
          <Chip key={n} testID={`alarm-threshold-${n}`} label={`${n}%`} active={n === threshold} onPress={() => setThreshold(n)} />
        ))}
      </Row>
      <Row>
        <Button testID="alarm-save" label="Set alarm" onPress={() => void save()} style={{ flex: 1 }} />
        <Button kind="ghost" label="Cancel" onPress={onDone} />
      </Row>
    </Card>
  )
}

export function Chip({ label, active, onPress, testID }: { label: string; active?: boolean; onPress?: () => void; testID?: string }) {
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      style={{
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 4,
        borderWidth: 1,
        borderColor: active ? C.green : C.line,
        backgroundColor: active ? C.greenDim : 'transparent',
      }}
    >
      <View>
        <T size="sm" bold={active} tone={active ? 'green' : 'muted'}>
          {label}
        </T>
      </View>
    </Pressable>
  )
}
