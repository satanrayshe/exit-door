// Background alarm check. Android's WorkManager runs it about every 15 minutes at the earliest,
// and may delay it to save battery, so alarms are not instant.
import * as BackgroundTask from 'expo-background-task'
import * as TaskManager from 'expo-task-manager'
import { Platform } from 'react-native'
import { runAlarmCheck } from '@/lib/alarms'

export const ALARM_TASK = 'exit-door-alarm-check'

if (Platform.OS !== 'web') {
  TaskManager.defineTask(ALARM_TASK, async () => {
    try {
      await runAlarmCheck('background')
      return BackgroundTask.BackgroundTaskResult.Success
    } catch {
      return BackgroundTask.BackgroundTaskResult.Failed
    }
  })
}

export async function registerAlarmTask(): Promise<boolean> {
  if (Platform.OS === 'web') return false
  try {
    const status = await BackgroundTask.getStatusAsync()
    if (status !== BackgroundTask.BackgroundTaskStatus.Available) return false
    if (!(await TaskManager.isTaskRegisteredAsync(ALARM_TASK))) {
      await BackgroundTask.registerTaskAsync(ALARM_TASK, { minimumInterval: 15 })
    }
    return true
  } catch {
    return false
  }
}
