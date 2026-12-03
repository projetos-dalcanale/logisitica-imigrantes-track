import { useSyncExternalStore } from 'react'

const ouvir = (avisar) => {
  window.addEventListener('online', avisar)
  window.addEventListener('offline', avisar)
  return () => {
    window.removeEventListener('online', avisar)
    window.removeEventListener('offline', avisar)
  }
}

// O computador está com internet?
export const useOnline = () => useSyncExternalStore(ouvir, () => navigator.onLine)
