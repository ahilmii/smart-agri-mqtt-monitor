import { useStreamQuery } from './useSensorStream.js'
import { getMetrics } from '../services/api.js'
import { mockMetrics } from '../mocks/mockMetrics.js'

const loadDemo = () => mockMetrics

export default function useMetrics(demo, subscribe) {
  return useStreamQuery(demo ? loadDemo : getMetrics, subscribe)
}
