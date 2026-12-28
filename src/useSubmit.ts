import { useState } from 'preact/hooks'

/** Runs one action at a time and keeps the message if it fails. */
export function useSubmit() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function run(action: () => Promise<unknown>) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await action()
    } catch (problem) {
      setError((problem as Error).message)
    }
    setBusy(false)
  }
  return { busy, error, run }
}
