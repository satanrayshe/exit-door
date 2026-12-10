# Exit Door

**Your wallet shows what your tokens are priced at. Exit Door shows what you could walk out with.**

Exit Door is an Android app for Solana Seeker. For every token in your wallet it reads the pools behind it and
tells you what selling the whole bag would return right now. When that number starts to fall, your phone sounds
an alarm, and the exit is one signature away.

Built for the Long Tail hackathon (CoinGecko API x Superteam), Seeker Mobile Apps track.

- **APK:** [latest release](https://github.com/satanrayshe/exit-door/releases/latest)
- **Demo video:** https://youtu.be/ibPIuZR-vVo
- **API proxy and landing page:** https://exit-door-api.vercel.app

| Bags | Door check | Alarm | Fire drill |
| --- | --- | --- | --- |
| ![Bags](docs/screens/bags.png) | ![Door check](docs/screens/door-check.png) | ![Alarm](docs/screens/alarm.png) | ![Fire drill](docs/screens/drill.png) |

## The problem

A wallet values a bag at price times balance. For a token with a thin pool that number is not money you can take:
selling moves the price against you, and the more you hold relative to the pool, the more you lose. A bag listed
at $5,600 can come out as $2,800. People holding long-tail tokens usually find this out while they are selling.

## What the app does

- **Bags.** Connect a wallet through Mobile Wallet Adapter. Each token shows its listed value next to its exit
  value, with the worst gap called out at the top.
- **Door check.** Type a name, paste an address or link, scan a QR code, or share a link to Exit Door from another
  app. You get the exit value for a bag of the size you choose, how much can leave before the loss passes 10%, and
  plain-language warnings: live mint or freeze authority, holder concentration, pool age, sell pressure.
- **Alarms.** Set a rule on a token: the haircut on your bag passes a level, liquidity falls, or price falls. The
  phone checks in the background and fires a high-priority notification that opens the door check.
- **Fire drill.** Rehearse the exit on devnet. The app puts a test bag in your wallet, you sign one transaction to
  sell it back, and it reports how long the exit took from tap to confirmation. No SOL needed.
- **Exit.** With the network set to Mainnet, sell a real bag to USDC through Jupiter with one signature.

## Try it in two minutes

You need an Android phone or emulator and a wallet that supports Mobile Wallet Adapter. The
[Fake Wallet](https://github.com/solana-mobile/mobile-wallet-adapter/releases) works.

1. Install the APK from the [latest release](https://github.com/satanrayshe/exit-door/releases/latest).
2. Tap **Connect wallet** and approve the sign-in in your wallet.
3. A test wallet is empty on mainnet, so tap **Load a sample wallet**. It loads a public wallet that recently
   bought in a trending pool.
4. Open a bag to see its door check. Tap **Set an alarm on this door**, then **Check now** on the Alarms tab.
5. Open the **Drill** tab, tap **Get a test bag**, then **Exit the test bag** and approve the transaction in your
   wallet. The app shows the confirmed devnet signature.

## How Coingecko API is used

CoinGecko data is the product: every number on screen except the live route quote comes from it. The app never
calls CoinGecko directly. It calls a small proxy (`server/`) that holds the key.

| Screen | Endpoint | Used for |
| --- | --- | --- |
| Bags, alarms | `/onchain/networks/solana/tokens/multi/{addresses}` with `include=top_pools` | Price, total pool reserves and main pool for up to 120 held tokens, in batches |
| Door check | `/onchain/networks/solana/tokens/{address}/pools` | Where the token can be sold, with reserves and age per pool |
| Door check | `/onchain/networks/solana/tokens/{address}/info` | Mint and freeze authority, honeypot flag, holder count and top-10 share |
| Door check | `/onchain/networks/solana/pools/{pool}/trades` | Buy and sell flow over the last hour, largest recent sale |
| Door check | `/onchain/networks/solana/pools/{pool}/ohlcv/hour` | Price line and distance from the 24h high |
| Door check | `/onchain/networks/solana/tokens/{address}/top_holders` | Top holders (paid plans only, skipped otherwise) |
| Door check | `/onchain/networks/solana/pools/{address}` | Resolving a pasted pool link to its token |
| Check | `/onchain/networks/solana/trending_pools` | One-tap examples, and the source of the sample wallet |
| Check | `/onchain/search/pools` | Finding a token by name |
| Everywhere | `/simple/price` | Showing values in the user's currency (14 supported) |

The exit value is computed from these reserves (see "How the numbers are worked out"). Every screen that shows the
data carries "Data by CoinGecko API", linked as the attribution guide asks.

With `COINGECKO_API_KEY` set, the proxy uses the CoinGecko API on-chain endpoints. Without a key it falls back to
CoinGecko's keyless public endpoints (the public API for prices, the GeckoTerminal public API for on-chain data),
which carry the same data at lower rate limits.

## How Solana Mobile is used

- **Started from the official template.** Scaffolded with `npx solana-mobile@latest create -t expo-web3js-wallet`;
  the first commit is the untouched template.
- **Mobile Wallet Adapter for connect.** Sign in with Solana through `@wallet-ui/react-native-web3js`, with a plain
  authorization fallback for wallets that do not support sign-in.
- **Mobile Wallet Adapter for signing.** The drill transaction (devnet) and the exit swap (mainnet) are signed in
  the user's wallet. The app never sees a key.
- **On-chain reads.** Holdings come from `getBalance` and `getTokenAccountsByOwner` for both token programs.
- **Things only a phone does.** Background checks with WorkManager, high-priority local notifications on their own
  channel, an Android share target so any app can send a token link to Exit Door, and a camera QR scanner.
- **SKR.** The Seeker token has a pinned door check on the Check tab.

The wallet flow is tested on every push: GitHub Actions builds the APK, boots an Android emulator, installs the
Fake Wallet and runs the flows in `e2e/flows` with Maestro. They cover sign-in, the door check, an alarm firing as
a notification, and a drill transaction signed in the wallet and confirmed on devnet. The app has been tested on
the emulator with the Fake Wallet, not yet on a physical Seeker.

## How the numbers are worked out

A token's pools are treated as one constant-product pool. CoinGecko reports the reserve on both sides in USD, so
the side a seller can drain is half of it, `Q`. Selling a bag with listed value `V` at a 0.3% fee returns

```
exit = Q * V * 0.997 / (Q + V * 0.997)
```

For constant-product pools quoted at the same price this is exact, because the best split across them is
proportional to depth. Concentrated-liquidity pools usually do better than this near the current price, so the
estimate leans cautious for large bags.

Measured against live Jupiter quotes for the 12 tokens in CoinGecko's trending Solana pools on 10 Dec 2026
(`server/scripts/accuracy.ts`):

| Bag size | Median gap between estimate and live quote | Worst gap |
| --- | --- | --- |
| $100 | 0.55% of bag value | 2.05% |
| $1,000 | 1.91% | 8.08% |
| $10,000 | 6.63% | 27.14% |

In 29 of 36 cases the estimate was within 5% of the bag value, and where it missed by more it was below the quote,
not above it. For a bag you hold, the door check also shows the live Jupiter quote next to the estimate.

## Project layout

```
app/                 Screens (expo-router): Bags, Check, Alarms, Drill, Settings, token door check, scan
components/          UI kit and feature components
lib/                 API client, alarm rules and check, background task, notifications, formatting, stores
server/              Vercel functions: the CoinGecko proxy, exit maths, Jupiter quote and swap, devnet drill relayer
server/test/         Unit tests for the exit maths, warning flags and the drill transaction guard
e2e/                 Maestro flows and the emulator script used in CI
.github/workflows/   APK build and emulator test
```

## Run it yourself

### App

Requirements: Node 24, JDK 17 and the Android SDK.

```bash
npm install
cp .env.example .env        # optional: point the app at your own proxy
npx expo run:android         # debug build on a connected device or emulator
```

Release APK, as CI builds it:

```bash
npx expo prebuild -p android --no-install
cd android && ./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a,x86_64 -Pandroid.enableMinifyInReleaseBuilds=false
```

### Proxy

```bash
cd server
npm install
cp .env.example .env         # add COINGECKO_API_KEY; leave empty to use the keyless public endpoints
npm test
npx vercel dev               # or: npx vercel deploy --prod
```

Drill mode needs a devnet-only relayer keypair and a test mint. `npx tsx scripts/setup-drill.ts <keypair file>`
creates both and prints the two values for `.env`. Fund the relayer address with devnet SOL from
https://faucet.solana.com first.

No API key is in this repository or in the APK. Keys live only in the proxy's environment.

## Limits, stated plainly

- Exit values are estimates from pool reserves, not quotes. The table above shows how far off they can be.
- Android decides when background work runs. Checks happen about every 15 minutes at best and can be delayed by
  battery saving, so an alarm is a warning, not a guarantee.
- Holder shares can include exchange and pool wallets, so a high top-10 share is a prompt to look, not proof.
- The mainnet exit swap is built by Jupiter and was verified by simulating it for real holders. It has not been
  run with real funds as part of this build.
- The drill uses a test token on devnet. It rehearses your wallet's signing path, not market conditions.
- Wallets with more than 120 tokens have only the first 120 read.

## Built during the hackathon

Everything in this repository was written from 10 Dec 2026, starting from the Solana Mobile template named above.

## License

Apache-2.0, as in the template. Data by [CoinGecko API](https://www.coingecko.com/en/api/?utm_source=exit-door&utm_medium=referral).
