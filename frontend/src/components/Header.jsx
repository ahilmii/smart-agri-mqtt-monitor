import ConnectionStatus from './ConnectionStatus.jsx'

export default function Header({ status }) {
  return (
    <header className="masthead">
      <div className="container brand">
        <svg className="logo" viewBox="0 0 48 48" aria-hidden="true">
          <path fill="#b7ed94" d="M23 26C22 13 30 6 45 6c0 14-8 21-22 20Z" />
          <path fill="white" d="M23 30C11 31 4 25 3 13c12 0 20 5 20 17Z" />
          <path d="M24 40V25M7 43Q24 34 41 43" stroke="white" strokeWidth="3" strokeLinecap="round" fill="none" />
        </svg>
        <div>
          <p className="wordmark">SmartFarm</p>
          <p className="subtitle">Akıllı Tarım IoT Sensör İzleme Sistemi</p>
        </div>
        <ConnectionStatus status={status} />
      </div>
    </header>
  )
}
