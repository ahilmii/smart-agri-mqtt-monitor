// Yalnızca demo modu için, örnek son ölçümden geriye doğru üretilir.
export function mockHistory(sensor, limit) {
  return Array.from({ length: limit }, (_, i) => {
    const time = Date.parse(sensor.publishedAt) - i * 2000
    return {
      sensorId: sensor.sensorId,
      unit: sensor.unit,
      value: Number((sensor.lastValue + Math.sin(i / 4) + 0.3 * Math.sin(i)).toFixed(2)),
      publishedAt: new Date(time).toISOString(),
      receivedAt: new Date(time + 30).toISOString(),
    }
  })
}
