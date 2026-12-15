const labels = {
  connecting: 'Bağlanıyor',
  live: 'Canlı bağlantı aktif',
  reconnecting: 'Bağlantı kesildi · Yeniden bağlanıyor',
  closed: 'Bağlantı kesildi',
  demo: 'Demo modu',
}

export default function ConnectionStatus({ status }) {
  return <span role="status" className="connection" data-stream={status}>{labels[status]}</span>
}
