import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { Tabs } from 'expo-router'
import React from 'react'
import { C } from '@/constants/theme'

const icon =
  (name: React.ComponentProps<typeof MaterialIcons>['name']) =>
  ({ color }: { color: unknown }) => <MaterialIcons name={name} size={24} color={color as string} />

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: C.green,
        tabBarInactiveTintColor: C.faint,
        tabBarStyle: { backgroundColor: C.bg, borderTopColor: C.line },
        sceneStyle: { backgroundColor: C.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Bags', tabBarIcon: icon('account-balance-wallet'), tabBarButtonTestID: 'tab-bags' }} />
      <Tabs.Screen name="check" options={{ title: 'Check', tabBarIcon: icon('meeting-room'), tabBarButtonTestID: 'tab-check' }} />
      <Tabs.Screen name="alarms" options={{ title: 'Alarms', tabBarIcon: icon('notifications-active'), tabBarButtonTestID: 'tab-alarms' }} />
      <Tabs.Screen name="drill" options={{ title: 'Drill', tabBarIcon: icon('directions-run'), tabBarButtonTestID: 'tab-drill' }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings', tabBarIcon: icon('settings'), tabBarButtonTestID: 'tab-settings' }} />
    </Tabs>
  )
}
