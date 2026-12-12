import { useEffect, useRef, useState } from 'react'
import { CartesianGrid, DefaultTooltipContent, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import useSensorHistory from '../hooks/useSensorHistory.js'
import { formatDate, formatUnit, formatValue } from '../utils/formatters.js'

const styles = new Map([
  ['temperature', ['Sıcaklık', '#d56a13']],
  ['soil_moisture', ['Toprak nemi', '#27834B']],
  ['humidity', ['Hava nemi', '#2670aa']],
])
const styleFor = type => styles.get(type) ?? ['Sensör', '#7051a3']
const clock = new Intl.DateTimeFormat('tr-TR', { timeZone: 'Europe/Istanbul', timeStyle: 'medium' })
const rounded = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 })

function MeasurementTooltip(props) {
  const { active, activeIndex } = props
  const content = useRef(null)
  const announcement = useRef(null)

  // Canlı veri kayarken aynı noktayı sürekli okumak yerine seçim değişimini duyur.
  useEffect(() => {
    announcement.current.textContent = active ? content.current.innerText : ''
  }, [active, activeIndex])

  return (
    <>
      <div ref={content}><DefaultTooltipContent {...props} accessibilityLayer={false} /></div>
      <span ref={announcement} className="visually-hidden" aria-live="polite" aria-atomic="true" />
    </>
  )
}

function Plot({ points, sensor }) {
  const [name, color] = styleFor(sensor.sensorType)
  const unit = formatUnit(sensor.unit)
  const values = points.map(point => point.value)
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length
  const stats = [['Minimum', Math.min(...values)], ['Ortalama', mean], ['Maksimum', Math.max(...values)]]

  return (
    <>
      <div className="plot">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={points} title={`${name} · ${sensor.sensorId} · ${unit} · İstanbul saati`}
            margin={{ top: 12, right: 28, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="#dfe8e2" strokeDasharray="4 4" />
            <XAxis dataKey="time" type="number" scale="time" domain={['dataMin', 'dataMax']}
              tickFormatter={clock.format} minTickGap={24} axisLine={false} tickLine={false} tickMargin={10} />
            <YAxis width={64} domain={['auto', 'auto']} tickFormatter={v => `${rounded.format(v)} ${unit}`}
              axisLine={false} tickLine={false} tickMargin={8} />
            <Tooltip content={MeasurementTooltip} isAnimationActive={false} labelFormatter={time => formatDate(new Date(time).toISOString())}
              formatter={value => [`${formatValue(value)} ${unit}`, name]} />
            <Line dataKey="value" stroke={color} strokeWidth={2.4} type="linear"
              dot={points.length === 1 ? { r: 5, fill: color } : false} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <p className="muted">İstatistikler yalnızca seçilen aralıktaki {points.length} geçerli ölçümü kapsar.</p>
      <dl className="history-stats">
        {stats.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{label === 'Ortalama' ? rounded.format(value) : formatValue(value)} <small>{unit}</small></dd>
          </div>
        ))}
      </dl>
    </>
  )
}

function History({ sensor, limit, demo, subscribe }) {
  const { result, reload } = useSensorHistory(sensor, limit, demo, subscribe)
  return (
    <>
      <button type="button" disabled={!result} onClick={reload}>
        {result?.error ? 'Grafiği tekrar yükle' : 'Grafiği yenile'}
      </button>
      <div className="history-body" aria-busy={!result}>
        {!result && <p role="status">Geçmiş ölçümler yükleniyor…</p>}
        {result?.error && <p role="alert">Geçmiş ölçümler alınamadı. {result.error} {result.points && 'Grafik güncel olmayabilir.'}</p>}
        {result?.skipped > 0 && <p className="muted">{result.skipped} geçersiz veya farklı birimli kayıt atlandı.</p>}
        {result?.points?.length === 0 && <p>{result.skipped ? 'Geçerli ölçüm bulunamadı.' : 'Henüz ölçüm kaydı yok.'}</p>}
        {result?.points?.length > 0 && <Plot points={result.points} sensor={sensor} />}
      </div>
    </>
  )
}

export default function SensorChart({ sensors, demo, loading, error, subscribe }) {
  const [selected, setSelected] = useState('')
  const [limit, setLimit] = useState(50)
  const sensor = sensors.find(item => item.sensorId === selected) ?? sensors[0]
  return (
    <section className="card panel history">
      <h2>Geçmiş Ölçümler</h2>
      {!sensor ? (
        <p className="muted">{loading ? 'Sensörler yükleniyor…' : error ? 'Sensör listesi alınamadı.' : 'Gösterilecek sensör yok.'}</p>
      ) : (
        <div className="history-controls">
          {demo && <strong>Demo modu · Geçmiş ölçümler temsilidir.</strong>}
          <label>Sensör
            <select value={sensor.sensorId} onChange={e => setSelected(e.target.value)}>
              {sensors.map(item => (
                <option value={item.sensorId} key={item.sensorId}>
                  {styleFor(item.sensorType)[0]} · {item.sensorId}{item.status === 'OFFLINE' ? ' (OFFLINE)' : ''}
                </option>
              ))}
            </select>
          </label>
          <label>Kayıt sayısı
            <select value={limit} onChange={e => setLimit(Number(e.target.value))}>
              {[20, 50, 100, 500].map(n => <option key={n} value={n}>Son {n}</option>)}
            </select>
          </label>
          <History key={JSON.stringify([sensor.sensorId, sensor.unit, limit, demo])}
            sensor={sensor} limit={limit} demo={demo} subscribe={subscribe} />
        </div>
      )}
    </section>
  )
}
