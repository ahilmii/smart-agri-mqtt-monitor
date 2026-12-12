const number = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 })

export default function MetricCard({ label, tone, path, value, unit, detail }) {
  const available = Number.isFinite(value)
  return (
    <div className="card metric">
      <dt>
        <span className={`icon ${tone}`} aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
            strokeLinecap="round" strokeLinejoin="round"><path d={path} /></svg>
        </span>
        {label}
      </dt>
      <dd>
        {available ? number.format(value) : '—'}
        {available && unit && <small> {unit}</small>}
        {detail && <span className="muted">{detail}</span>}
      </dd>
    </div>
  )
}
