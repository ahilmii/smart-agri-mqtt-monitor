import Header from './components/Header.jsx'
import DashboardLayout from './components/DashboardLayout.jsx'
import Footer from './components/Footer.jsx'
import useSensors from './hooks/useSensors.js'
import './styles/global.css'
import './styles/dashboard.css'

export default function App() {
  const sensorState = useSensors()
  return (
    <>
      <Header status={sensorState.status} />
      <DashboardLayout sensorState={sensorState} />
      <Footer />
    </>
  )
}
