import { useMobileWallet } from '@wallet-ui/react-native-web3js'
import { settingsStore, useStore } from '@/lib/store'

/** The wallet whose bags are on screen: a pasted address if set, otherwise the connected wallet. */
export function useWalletView() {
  const { account } = useMobileWallet()
  const settings = useStore(settingsStore)
  const connected = account?.address.toString() ?? null
  const viewing = settings.watchAddress || connected
  return { connected, viewing, isOwn: Boolean(connected && viewing === connected), fiat: settings.fiat }
}
