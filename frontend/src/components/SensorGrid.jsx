import SensorCard from './SensorCard.jsx'

export default function SensorGrid({ sensors = [] }) {
  if (!sensors.length) {
    return <p className="card muted">Bu serada henüz sensör bulunmuyor.</p>
  }

  return (
    <div className="grid sensors">
      {sensors.map(sensor => <SensorCard key={sensor.sensorId} sensor={sensor} />)}
    </div>
  )
}
