import { formatDate } from '../utils/formatters.js'

const types = new Map([
  ['SENSOR_ONLINE', ['Çevrim içi', 'green', 'M5 12l5 5 9-10']],
  ['SENSOR_OFFLINE', ['Çevrim dışı', 'red', 'M6 6l12 12M18 6 6 18']],
  ['DUPLICATE_DROPPED', ['Tekrar elendi', 'amber', 'M9 9h12v12H9z M5 15H3V3h12v2']],
  ['MALFORMED_PAYLOAD', ['Hatalı mesaj', 'red', 'M12 3 2 20h20L12 3Z M12 9v4m0 3v.2']],
])

function EventType({ type }) {
  const [label, tone, path] = types.get(type) ?? [type.trim() || 'Bilinmeyen olay', 'neutral', 'M12 6v.2m0 4V18']
  return (
    <span className={`event-type ${tone}`} title={type}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
        strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={path} /></svg>
      {label}
    </span>
  )
}

function timeOf(event) {
  const time = Date.parse(event.occurredAt)
  return Number.isFinite(time) ? time : -Infinity
}

export default function NetworkEventsTable({ query, demo }) {
  const { data, loading, error } = query
  const events = [...new Map(data?.recentEvents.map(event => [event.id, event])).values()]
    .sort((a, b) => timeOf(b) - timeOf(a) || b.id - a.id)
    .slice(0, 20)
  return (
    <section className="card panel events">
      <h2 id="events">Son Ağ Olayları</h2>
      {demo && <p className="muted">Demo olayları temsilidir.</p>}
      {error && <p role="status">{data ? 'Olay listesi güncel olmayabilir.' : 'Olaylar alınamadı.'}</p>}
      <table aria-labelledby="events">
        <thead><tr><th>Tarih ve saat</th><th>Sensör ID</th><th>Olay türü</th></tr></thead>
        <tbody>
          {events.map(event => (
            <tr key={event.id}>
              <td>{formatDate(event.occurredAt)}</td>
              <td>{event.sensorId || '—'}</td>
              <td><EventType type={event.eventType} /></td>
            </tr>
          ))}
          {!events.length && !error && (
            <tr><td colSpan="3" className="muted">{loading ? 'Olaylar yükleniyor…' : 'Henüz ağ olayı yok.'}</td></tr>
          )}
        </tbody>
      </table>
    </section>
  )
}
