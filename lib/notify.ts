// Local notifications for alarms. Nothing is sent to a push service.
import * as Notifications from 'expo-notifications'
import { Platform } from 'react-native'

export const ALARM_CHANNEL = 'exit-alarms'
export const ALARM_CATEGORY = 'exit-alarm'

let configured = false

export async function configureNotifications() {
  if (configured || Platform.OS === 'web') return
  configured = true
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  })
  await Notifications.setNotificationChannelAsync(ALARM_CHANNEL, {
    name: 'Exit alarms',
    description: 'Fires when a token you watch gets harder to sell.',
    importance: Notifications.AndroidImportance.MAX,
    vibrationPattern: [0, 400, 200, 400, 200, 800],
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    enableVibrate: true,
    bypassDnd: true,
  })
  await Notifications.setNotificationCategoryAsync(ALARM_CATEGORY, [
    { identifier: 'open', buttonTitle: 'Open the door check', options: { opensAppToForeground: true } },
  ])
}

export async function notificationsAllowed(ask: boolean): Promise<boolean> {
  if (Platform.OS === 'web') return false
  const current = await Notifications.getPermissionsAsync()
  if (current.granted) return true
  if (!ask || !current.canAskAgain) return false
  const asked = await Notifications.requestPermissionsAsync()
  return asked.granted
}

export async function fireAlarmNotification(input: { title: string; body: string; mint: string; amount: number }) {
  if (Platform.OS === 'web') return
  await configureNotifications()
  await Notifications.scheduleNotificationAsync({
    content: {
      title: input.title,
      body: input.body,
      categoryIdentifier: ALARM_CATEGORY,
      data: { mint: input.mint, amount: input.amount },
      priority: Notifications.AndroidNotificationPriority.MAX,
      sound: true,
    },
    trigger: { channelId: ALARM_CHANNEL },
  })
}
