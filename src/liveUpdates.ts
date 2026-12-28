import { openLiveSocket } from './api'

const FIRST_RETRY_MS = 1000
const MAX_RETRY_MS = 60_000

/** Calls back when anyone changes the board, while this page is visible. Returns a way to stop. */
export function watchChanges(onChange: () => void) {
  let socket: WebSocket | null = null
  let retryTimer = 0
  let retryMs = FIRST_RETRY_MS

  function disconnect() {
    clearTimeout(retryTimer)
    if (socket) socket.onclose = null
    socket?.close()
    socket = null
  }

  function connect() {
    disconnect()
    socket = openLiveSocket()
    socket.onmessage = onChange
    socket.onopen = () => {
      // Something may have changed while it was cut off.
      if (retryMs > FIRST_RETRY_MS) onChange()
      retryMs = FIRST_RETRY_MS
    }
    socket.onclose = () => {
      retryTimer = window.setTimeout(connect, retryMs)
      retryMs = Math.min(retryMs * 2, MAX_RETRY_MS)
    }
  }

  // iOS can leave a dead socket behind in an app that was in the background, so start again.
  const followVisibility = () => (document.visibilityState === 'visible' ? connect() : disconnect())

  followVisibility()
  document.addEventListener('visibilitychange', followVisibility)
  return () => {
    document.removeEventListener('visibilitychange', followVisibility)
    disconnect()
  }
}
