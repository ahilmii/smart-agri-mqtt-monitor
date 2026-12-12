import MetricCard from './MetricCard.jsx'

export default function MetricsGrid({ query, demo }) {
  const { data, loading, error, reload } = query
  const measured = data?.totalAcceptedMessages > 0
  const last = measured ? `Son mesaj: ${data.lastLatencyMs.toLocaleString('tr-TR')} ms` : 'Henüz ölçüm yok'
  return (
    <section className="metrics-section" aria-busy={loading}>
      <div className="metrics-heading">
        <h2>Ağ Metrikleri</h2>
        {!demo && <button type="button" onClick={reload} disabled={loading}>
          {error ? 'Metrikleri tekrar yükle' : 'Metrikleri yenile'}
        </button>}
      </div>
      <p className="muted">{demo && <strong>Demo metrikleri temsilidir. </strong>}
        Sayaçlar ve ortalama gecikme sunucu başlangıcından beri birikimlidir. Uygulama düzeyindeki gecikme, ölçümün yayınlanmasından sunucuya ulaşmasına kadar geçen süredir.
      </p>
      {loading && <p role="status">Metrikler yükleniyor…</p>}
      {error && <p className="stream-warning" role="alert">Ağ metrikleri ve olaylar güncellenemedi. {error}
        {data && ' Son veriler güncel olmayabilir.'}</p>}
      <dl className="grid metrics">
        <MetricCard label="Kabul edilen mesajlar" tone="green" value={data?.totalAcceptedMessages}
          path="M21 12a9 9 0 1 1-9-9 9 9 0 0 1 9 9 M8 12l3 3 5-6" />
        <MetricCard label="Tekrarlanan mesajlar" tone="amber" value={data?.duplicateMessages}
          path="M9 9h12v12H9z M5 15H3V3h12v2" />
        <MetricCard label="Hatalı mesajlar" tone="red" value={data?.malformedMessages}
          path="M12 3 2 20h20L12 3Z M12 9v4m0 3v.2" />
        <MetricCard label="Ortalama gecikme" tone="blue" unit="ms" detail={data && last}
          value={measured ? data.averageLatencyMs : null}
          path="M21 12a9 9 0 1 1-9-9 9 9 0 0 1 9 9 M12 7v5l4 2" />
      </dl>
    </section>
  )
}
