import { clusterApiUrl } from '@solana/web3.js'
import { Cluster } from '@/components/cluster/cluster'
import { ClusterNetwork } from '@/components/cluster/cluster-network'

export class AppConfig {
  static name = 'Exit Door'
  static domain = 'exit-door-api.vercel.app'
  static uri = 'https://exit-door-api.vercel.app'
  static repo = 'https://github.com/satanrayshe/exit-door'
  // The proxy that holds the CoinGecko API key. No key ships in the app.
  static api = (process.env.EXPO_PUBLIC_API_URL || 'https://exit-door-api.vercel.app').replace(/\/$/, '')
  static clusters: Cluster[] = [
    {
      id: 'solana:devnet',
      name: 'Devnet',
      endpoint: clusterApiUrl('devnet'),
      network: ClusterNetwork.Devnet,
    },
    {
      id: 'solana:mainnet',
      name: 'Mainnet',
      endpoint: clusterApiUrl('mainnet-beta'),
      network: ClusterNetwork.Mainnet,
    },
  ]
}
