import { useLocation } from 'react-router-dom'
import { Bell, HelpCircle } from 'lucide-react'

const TITLES = {
  '/':           'Dashboard Overview',
  '/etl':        'ETL Pipeline',
  '/eda':        'Exploratory Data Analysis',
  '/clustering': 'Clustering Analysis',
  '/forecasting':'Forecasting Model',
}

export default function Navbar() {
  const { pathname } = useLocation()
  const title = TITLES[pathname] ?? 'Olist Analytics'

  return (
    <header className="h-14 bg-white border-b border-slate-200 flex items-center justify-between px-6 shrink-0">
      <h1 className="font-semibold text-slate-800">{title}</h1>
      <div className="flex items-center gap-3">
        <button className="text-slate-400 hover:text-slate-600 transition-colors">
          <HelpCircle size={20} />
        </button>
        <button className="text-slate-400 hover:text-slate-600 transition-colors">
          <Bell size={20} />
        </button>
        <div className="w-8 h-8 rounded-full bg-brand-600 flex items-center justify-center">
          <span className="text-white text-xs font-bold">DS</span>
        </div>
      </div>
    </header>
  )
}
