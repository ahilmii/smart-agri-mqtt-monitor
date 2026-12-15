import { formatDate, formatUnit, formatValue } from '../utils/formatters.js'

const types = new Map([
  ['temperature', { name: 'Sıcaklık', tone: 'amber', path: 'M9 14V6a3 3 0 0 1 6 0v8a5 5 0 1 1-6 0Z M12 10v8m6-12h2m-2 4h1' }],
  ['soil_moisture', { name: 'Toprak nemi', tone: 'green', path: 'M3 19q9-4 18 0M12 17v-5Q4 12 4 5q8 0 8 7Q12 3 21 3q0 9-9 9' }],
  ['humidity', { name: 'Hava nemi', tone: 'blue', path: 'M12 2C10 6 5 10 5 14a7 7 0 0 0 14 0c0-4-5-8-7-12Z M9 14q0 3 3 3' }],
])
const generic = { name: 'Sensör', tone: 'neutral', path: 'M5 5h14v14H5z M9 9h6v6H9z M12 2v3m0 14v3M2 12h3m14 0h3' }

export default function SensorCard({ sensor }) {
  const { sensorId, sensorType, location, status, unit, lastValue, lastSeenAt } = sensor
  const { name, tone, path } = types.get(sensorType) ?? generic
  const state = ['ONLINE', 'OFFLINE'].includes(status) ? status : 'Bilinmiyor'
  const hasValue = Number.isFinite(lastValue)

  return (
    <article className="card sensor">
      <div className="sensor-heading">
        <span className={`icon ${tone}`} aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d={path} />
          </svg>
        </span>
        <div>
          <h3>{name}</h3>
          <p className="muted">{sensorId}</p>
        </div>
        <span className="status" data-state={state}>{state}</span>
      </div>
      <div className="measurement">
        <p className={hasValue ? 'reading' : 'muted'}>
          {formatValue(lastValue)} {hasValue && <small>{formatUnit(unit)}</small>}
        </p>
        {hasValue && state === 'OFFLINE' && <p className="stale">Son ölçüm güncel değil</p>}
      </div>
      <dl className="sensor-details">
        <div><dt>Konum</dt><dd>{location}</dd></div>
        <div><dt>Son görülme</dt><dd>{formatDate(lastSeenAt)}</dd></div>
      </dl>
    </article>
  )
}
