import { CameraView, useCameraPermissions } from 'expo-camera'
import { useRouter } from 'expo-router'
import React, { useRef } from 'react'
import { View } from 'react-native'
import { Button, Notice, Screen, T } from '@/components/ui/kit'
import { C } from '@/constants/theme'
import { extractAddress } from '@/lib/format'

// Scans a QR code that holds a token address, a Solana Pay link or a link to a token page.
export default function ScanScreen() {
  const [permission, requestPermission] = useCameraPermissions()
  const router = useRouter()
  const handled = useRef(false)

  if (!permission) {
    return <Screen edges={[]} />
  }
  if (!permission.granted) {
    return (
      <Screen edges={[]}>
        <Notice title="Camera access is needed to scan" body="Exit Door only uses the camera on this screen, to read a QR code. Nothing is recorded or uploaded.">
          <Button label="Allow camera" onPress={() => void requestPermission()} />
        </Notice>
      </Screen>
    )
  }
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <CameraView
        style={{ flex: 1 }}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={({ data }) => {
          if (handled.current) return
          const address = extractAddress(data)
          if (!address) return
          handled.current = true
          router.replace({ pathname: '/token/[mint]', params: { mint: address } })
        }}
      />
      <View style={{ padding: 16 }}>
        <T tone="muted" size="sm" style={{ textAlign: 'center' }}>
          Point the camera at a QR code with a Solana token address.
        </T>
      </View>
    </View>
  )
}
