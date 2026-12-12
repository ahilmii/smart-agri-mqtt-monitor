const baseUrl = (import.meta.env.VITE_API_BASE_URL?.trim() || 'http://localhost:8080')
  .replace(/\/+$/, '')
const timeoutMs = 10000
export const streamUrl = `${baseUrl}/api/sensors/stream`

function isSensor(item) {
  return item != null &&
    ['sensorId', 'sensorType', 'location', 'status', 'unit'].every(
      key => typeof item[key] === 'string' && item[key].trim() !== ''
    ) &&
    (item.lastValue === null || Number.isFinite(item.lastValue)) &&
    ['lastSeenAt', 'publishedAt'].every(key => item[key] === null || typeof item[key] === 'string')
}

async function fetchJson(path, signal) {
  const timeout = globalThis.AbortSignal.timeout(timeoutMs)
  const request = signal ? globalThis.AbortSignal.any([signal, timeout]) : timeout
  let data
  try {
    const response = await globalThis.fetch(`${baseUrl}/api/${path}`, {
      method: 'GET', signal: request, headers: { Accept: 'application/json' },
    })
    if (!response.ok) {
      throw new Error(`Veriler alınamadı (HTTP ${response.status}).`)
    }
    data = await response.json()
  } catch (error) {
    if (signal?.aborted) throw error
    if (timeout.aborted) throw new Error('İstek zaman aşımına uğradı.', { cause: error })
    if (error instanceof SyntaxError) throw new Error('Sunucu geçersiz JSON döndürdü.', { cause: error })
    if (error instanceof TypeError) {
      throw new Error('Sunucuya ulaşılamadı. Bağlantıyı ve API adresini kontrol edin.', { cause: error })
    }
    throw error
  }

  return data
}

export async function getLatestSensors(signal) {
  const data = await fetchJson('sensors/latest', signal)
  if (!Array.isArray(data) || !data.every(isSensor) ||
      new Set(data.map(item => item.sensorId)).size !== data.length) {
    throw new Error('Sunucudan beklenen sensör listesi alınamadı.')
  }
  return data
}

export async function getSensorHistory(sensorId, limit, signal) {
  const data = await fetchJson(`sensors/${encodeURIComponent(sensorId)}/history?limit=${limit}`, signal)
  if (!Array.isArray(data) || data.some(row => row?.sensorId !== sensorId ||
    typeof row.unit !== 'string' || !('value' in row) || !('publishedAt' in row) ||
    !(row.receivedAt === null || typeof row.receivedAt === 'string'))) {
    throw new Error('Geçmiş ölçümlerin biçimi geçersiz.')
  }
  return data.slice(0, limit)
}

export async function getMetrics(signal) {
  const data = await fetchJson('metrics', signal)
  const counters = ['totalAcceptedMessages', 'duplicateMessages', 'malformedMessages', 'lastLatencyMs']
  if (!Array.isArray(data?.recentEvents) ||
      counters.some(key => !Number.isSafeInteger(data[key]) || data[key] < 0) ||
      !Number.isFinite(data.averageLatencyMs) || data.averageLatencyMs < 0 ||
      data.recentEvents.some(event => !Number.isSafeInteger(event?.id) ||
        (event.sensorId !== null && typeof event.sensorId !== 'string') ||
        typeof event.eventType !== 'string' ||
        (event.occurredAt !== null && typeof event.occurredAt !== 'string'))) {
    throw new Error('Metrik yanıtının biçimi geçersiz.')
  }
  return data
}
