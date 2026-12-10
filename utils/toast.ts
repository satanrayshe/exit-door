import { Platform, ToastAndroid } from 'react-native'

/** Short on-screen message. Uses the Android system toast; logs on other platforms. */
export function toast(text: string, long = false) {
  if (Platform.OS === 'android') {
    ToastAndroid.show(text, long ? ToastAndroid.LONG : ToastAndroid.SHORT)
  } else {
    console.log(text)
  }
}
