import { useCallback } from 'react'
import { useStreamQuery } from './useSensorStream.js'
import { getSensorHistory } from '../services/api.js'
import { mockHistory } from '../mocks/mockHistory.js'
import { formatUnit } from '../utils/formatters.js'

function prepare(rows, unit) {
  const points = []
  for (const row of rows) {
    const stamp = row.publishedAt
    const time = typeof stamp === 'string' && /^\d{4}-\d\d-\d\dT.*(Z|[+-]\d\d:\d\d)$/.test(stamp)
      ? Date.parse(stamp) : NaN
    if (Number.isFinite(time) && Number.isFinite(row.value) && formatUnit(row.unit) === unit) {
      points.push({ time, value: row.value })
    }
  }
  points.sort((a, b) => a.time - b.time)
  return { points, skipped: rows.length - points.length }
}

export default function useSensorHistory(sensor, limit, demo, subscribe) {
  const { sensorId, unit } = sensor
  const example = demo ? sensor : null
  const load = useCallback(async signal => {
    const rows = example ? mockHistory(example, limit)
      : await getSensorHistory(sensorId, limit, signal)
    return prepare(rows, formatUnit(unit))
  }, [example, limit, sensorId, unit])

  const { data, error, reload } = useStreamQuery(load, subscribe)
  return { result: error ? { ...data, error } : data, reload }
}
