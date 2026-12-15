import NetInfo from '@react-native-community/netinfo'
import { useEffect, useState } from 'react'

/** true when the phone says it has internet. The server may still be unreachable: scanning handles that too. */
export function useOnline(): boolean {
  const [online, setOnline] = useState(true)
  useEffect(() => NetInfo.addEventListener((s) => setOnline(!!s.isConnected && s.isInternetReachable !== false)), [])
  return online
}
