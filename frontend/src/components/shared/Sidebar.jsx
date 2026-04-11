import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard,
  Database,
  BarChart2,
  GitBranch,
  TrendingUp,
  Activity,
} from 'lucide-react'

const NAV = [
  { to: '/',           label: 'Dashboard',   icon: LayoutDashboard },
  { to: '/etl',        label: 'ETL Pipeline',icon: Database         },
  { to: '/eda',        label: 'EDA',         icon: BarChart2        },
  { to: '/clustering', label: 'Clustering',  icon: GitBranch        },
  { to: '/forecasting',label: 'Forecasting', icon: TrendingUp       },
]

export default function Sidebar() {
  return (
    <aside className="w-64 bg-sidebar flex flex-col shrink-0 h-full">
      {/* Logo */}
      <div className="flex items-center gap-3 px-6 py-5 border-b border-slate-700">
        <Activity className="text-brand-500 shrink-0" size={24} />
        <div>
          <p className="text-white font-semibold text-sm leading-tight">Olist Analytics</p>
          {/* <p className="text-slate-400 text-xs">Data Science CW2</p> */}
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {NAV.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-brand-600 text-white'
                  : 'text-slate-400 hover:text-white hover:bg-slate-700'
              }`
            }
          >
            <Icon size={18} />
            {label}
          </NavLink>
        ))}
      </nav>

      {/* Footer */}
      <div className="px-6 py-4 border-t border-slate-700">
        <p className="text-slate-500 text-xs">Team Inferno © 2026</p>
        {/* <p className="text-slate-600 text-xs mt-0.5">NIBM · Coventry University</p> */}
      </div>
    </aside>
  )
}
