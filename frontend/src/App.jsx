import { Routes, Route, Navigate } from 'react-router-dom'
import Sidebar from './components/shared/Sidebar'
import Navbar from './components/shared/Navbar'
import Home from './pages/Home'
import ETLPage from './pages/ETLPage'
import EDAPage from './pages/EDAPage'
import ClusteringPage from './pages/ClusteringPage'
import ForecastingPage from './pages/ForecastingPage'

export default function App() {
  return (
    <div className="flex h-screen overflow-hidden bg-slate-50">
      <Sidebar />
      <div className="flex flex-col flex-1 overflow-hidden">
        <Navbar />
        <main className="flex-1 overflow-y-auto p-6">
          <Routes>
            <Route path="/"           element={<Home />} />
            <Route path="/etl"        element={<ETLPage />} />
            <Route path="/eda"        element={<EDAPage />} />
            <Route path="/clustering" element={<ClusteringPage />} />
            <Route path="/forecasting"element={<ForecastingPage />} />
            <Route path="*"           element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  )
}
