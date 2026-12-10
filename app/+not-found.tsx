import { Link } from 'expo-router'
import { Screen, T } from '@/components/ui/kit'

export default function NotFoundScreen() {
  return (
    <Screen>
      <T size="xl" bold>
        Nothing here
      </T>
      <Link href="/">
        <T tone="green">Back to Bags</T>
      </Link>
    </Screen>
  )
}
