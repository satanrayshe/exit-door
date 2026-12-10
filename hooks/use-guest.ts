import { createStore, useStore } from '@/lib/store'

// Lets someone look around before connecting a wallet.
export const guestStore = createStore<{ guest: boolean }>('exit-door/guest', { guest: false })
export const useGuest = () => useStore(guestStore).guest
