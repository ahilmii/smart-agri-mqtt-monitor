import MetricsGrid from './MetricsGrid.jsx'
import NetworkEventsTable from './NetworkEventsTable.jsx'
import useMetrics from '../hooks/useMetrics.js'
import SensorGrid from './SensorGrid.jsx'
import { lazy, Suspense } from 'react'
import { formatDate } from '../utils/formatters.js'

const SensorChart = lazy(() => import('./SensorChart.jsx'))

function Icon({ path, tone = 'green' }) {
  return (
    <span className={`icon ${tone}`} aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d={path} />
      </svg>
    </span>
  )
}

export default function DashboardLayout({ sensorState }) {
  const { sensors, loading, error, lastSuccess, demo, retry } = sensorState
  const metrics = useMetrics(demo, sensorState.subscribe)
  return (
    <main className="container">
      <div className="overview">
        <h1>Genel Bakış</h1>
        <span className="location">
          <Icon path="M3 21V9l9-6 9 6v12H3Zm6 0V11h6v10M3 9h18" />
          Greenhouse-1
        </span>
      </div>
      <MetricsGrid query={metrics} demo={demo} />
      <section>
        <h2>Sensör Durumları</h2>
        {['reconnecting', 'closed'].includes(sensorState.status) && (
          <p role="alert" className="stream-warning">
            Otomatik güncelleme durdu. Son veriler güncel olmayabilir.
            {sensorState.status === 'closed' && ' Bağlantı için sayfayı yeniden açın.'}
          </p>
        )}
        {demo ? (
          <p className="demo-note muted">Demo verileri kullanılıyor. Ölçümler ve sensör durumları temsilidir.</p>
        ) : (
          <div className={`api-status muted${error ? ' failed' : ''}`}>
            <div>
              {loading && <p role="status">Sensör verileri yükleniyor…</p>}
              {error && <p role="alert">Sensör verileri güncellenemedi. {error}</p>}
              {error && lastSuccess && <p>Son alınan veriler güncel olmayabilir.</p>}
              {lastSuccess && <p>Son başarılı sensör güncellemesi: {formatDate(lastSuccess)}</p>}
            </div>
            <button type="button" onClick={retry} disabled={loading}>
              {error ? 'Sensörleri tekrar yükle' : 'Sensörleri yenile'}
            </button>
          </div>
        )}
        {(demo || lastSuccess) && <SensorGrid sensors={sensors} />}
      </section>
      <Suspense fallback={<p role="status">Grafik yükleniyor…</p>}>
        <SensorChart sensors={sensors} demo={demo} loading={loading} error={error} subscribe={sensorState.subscribe} />
      </Suspense>
      <NetworkEventsTable query={metrics} demo={demo} />
    </main>
  )
}
