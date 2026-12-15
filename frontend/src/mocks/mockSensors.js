// Yalnızca arayüz demosu için temsili kayıtlar.
export const mockSensors = [
  {
    sensorId: 'temp-01', sensorType: 'temperature', location: 'greenhouse-1',
    status: 'ONLINE', unit: 'C', lastValue: 24.6,
    lastSeenAt: '2026-12-04T11:30:01Z', publishedAt: '2026-12-04T11:30:00Z',
  },
  {
    sensorId: 'soil-01', sensorType: 'soil_moisture', location: 'greenhouse-1',
    status: 'OFFLINE', unit: '%', lastValue: 42.8,
    lastSeenAt: '2026-12-04T11:12:04Z', publishedAt: '2026-12-04T11:12:03Z',
  },
  {
    sensorId: 'humidity-01', sensorType: 'humidity', location: 'greenhouse-1',
    status: 'ONLINE', unit: '%', lastValue: 65.3,
    lastSeenAt: '2026-12-04T11:29:58Z', publishedAt: '2026-12-04T11:29:57Z',
  },
]
