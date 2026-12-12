import { getLatestSensors } from '../services/api.js'
import { mockSensors } from '../mocks/mockSensors.js'
import useSensorStream, { useStreamQuery } from './useSensorStream.js'

const demo = import.meta.env.VITE_DEMO_MODE === 'true'
const loadSensors = demo ? () => mockSensors : getLatestSensors

export default function useSensors() {
  const stream = useSensorStream(demo)
  const { data, loading, error, updatedAt, reload } = useStreamQuery(loadSensors, stream.subscribe)
  return {
    ...stream, sensors: data ?? [], loading, error, demo,
    lastSuccess: demo ? null : updatedAt, retry: reload,
  }
}
