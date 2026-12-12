import { useCallback, useEffect, useRef, useState } from 'react'
import { streamUrl } from '../services/api.js'

const batchMs = 400

export default function useSensorStream(demo) {
  const [status, setStatus] = useState('connecting')
  const [listeners] = useState(() => new Set())
  const subscribe = useCallback(refresh => {
    listeners.add(refresh)
    return () => listeners.delete(refresh)
  }, [listeners])

  useEffect(() => {
    if (demo) return
    let stream
    let timer
    // Sabit pencere: sonraki olaylar ilk bildirimin süresini uzatmaz.
    function schedule() {
      if (timer != null) return
      timer = globalThis.setTimeout(() => {
        timer = null
        listeners.forEach(refresh => refresh())
      }, batchMs)
    }
    function connected() {
      setStatus('live')
      schedule()
    }
    function disconnected() {
      setStatus(stream.readyState === globalThis.EventSource.CLOSED ? 'closed' : 'reconnecting')
    }
    // StrictMode'un ilk, geçici kurulumunda ağ bağlantısı açma.
    const start = globalThis.setTimeout(() => {
      stream = new globalThis.EventSource(streamUrl)
      stream.addEventListener('connected', connected)
      stream.addEventListener('sensor-update', schedule)
      stream.addEventListener('error', disconnected)
    }, 0)
    return () => {
      globalThis.clearTimeout(start)
      globalThis.clearTimeout(timer)
      if (!stream) return
      stream.removeEventListener('connected', connected)
      stream.removeEventListener('sensor-update', schedule)
      stream.removeEventListener('error', disconnected)
      stream.close()
    }
  }, [demo, listeners])

  return { status: demo ? 'demo' : status, subscribe }
}

// Her REST kaynağı kendi isteğini ve en fazla bir bekleyen yenilemeyi yönetir.
export function useStreamQuery(load, subscribe) {
  const [state, setState] = useState({ loading: true, data: null, error: null, updatedAt: null })
  const manual = useRef(null)
  useEffect(() => {
    const controller = new globalThis.AbortController()
    const { signal } = controller
    let busy = false
    let pending = false
    async function refresh() {
      if (busy) {
        pending = true
        return
      }
      busy = true
      try {
        const data = await load(signal)
        if (!signal.aborted) {
          setState({ loading: false, data, error: null, updatedAt: new Date().toISOString() })
        }
      } catch (error) {
        if (!signal.aborted) setState(prev => ({ ...prev, loading: false, error: error.message }))
      } finally {
        busy = false
        if (!signal.aborted && pending) {
          pending = false
          refresh()
        }
      }
    }
    manual.current = refresh
    const unsubscribe = subscribe(refresh)
    const initial = globalThis.setTimeout(refresh, 0)
    return () => {
      globalThis.clearTimeout(initial)
      unsubscribe()
      manual.current = null
      controller.abort()
    }
  }, [load, subscribe])
  return { ...state, reload: () => manual.current?.() }
}
