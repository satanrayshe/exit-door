import { getShareExtensionKey } from 'expo-share-intent'

// Shared text arrives as a deep link that is not a route. Send it to the home tab; the root
// layout reads the shared text and opens the door check.
export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  try {
    if (path.includes(`dataUrl=${getShareExtensionKey()}`)) {
      return '/'
    }
    return path
  } catch {
    return '/'
  }
}
