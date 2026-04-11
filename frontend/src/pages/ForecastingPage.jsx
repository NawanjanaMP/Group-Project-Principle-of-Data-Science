import { useEffect, useState } from 'react'
import {
  ComposedChart, Line, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend, ReferenceLine,
} from 'recharts'
import LoadingSpinner from '../components/shared/LoadingSpinner'
import ErrorAlert from '../components/shared/ErrorAlert'
import StatCard from '../components/shared/StatCard'
import { forecastingAPI } from '../services/api'
import { Target, Activity, TrendingUp, BarChart2 } from 'lucide-react'

const FORECAST_MONTHS_OPTIONS = [3, 6, 9, 12]

function MetricCard({ label, value, unit, description, color }) {
  const colors = {
    blue:   'border-blue-300   bg-blue-50   text-blue-700',
    green:  'border-green-300  bg-green-50  text-green-700',
    orange: 'border-orange-300 bg-orange-50 text-orange-700',
    purple: 'border-purple-300 bg-purple-50 text-purple-700',
  }
  return (
    <div className={`card border-t-4 ${colors[color]}`}>
      <p className="text-xs font-medium uppercase tracking-wide opacity-70">{label}</p>
      <p className="text-2xl font-bold mt-1">{value}<span className="text-sm font-normal ml-1 opacity-70">{unit}</span></p>
      <p className="text-xs opacity-60 mt-1">{description}</p>
    </div>
  )
}

export default function ForecastingPage() {
  const [orderFC,  setOrderFC]  = useState(null)
  const [revenueFC,setRevenueFC]= useState(null)
  const [months,   setMonths]   = useState(6)
  const [loading,  setLoading]  = useState(true)
  const [error,    setError]    = useState(null)

  const load = (m) => {
    setLoading(true)
    setError(null)
    Promise.all([
      forecastingAPI.getOrderForecast(m),
      forecastingAPI.getRevenueForecast(m),
    ])
      .then(([o, r]) => {
        setOrderFC(o.data)
        setRevenueFC(r.data)
      })
      .catch(e => setError(e.response?.data?.detail ?? e.message))
      .finally(() => setLoading(false))
  }

  useEffect(() => { load(months) }, [])

  const handleMonths = (m) => {
    setMonths(m)
    load(m)
  }

  // Combine historical + forecast into a single series
  const buildSeries = (fc) => {
    if (!fc) return []
    const hist = fc.historical.map(p => ({ ...p, type: 'historical' }))
    const fore = fc.forecast.map(p => ({ ...p, type: 'forecast' }))
    return [...hist, ...fore]
  }

  const orderSeries   = buildSeries(orderFC)
  const revenueSeries = buildSeries(revenueFC)

  // Split point for reference line
  const splitMonth = orderFC?.historical?.at(-1)?.year_month

  if (loading) return <LoadingSpinner message="Running forecasting model…" />
  if (error)   return <ErrorAlert message={error} />

  const m = orderFC?.metrics

  return (
    <div className="space-y-6">
      {/* Model info banner */}
      <div className="card bg-gradient-to-r from-brand-50 to-blue-50 border-brand-100">
        <div className="flex items-start gap-4">
          <TrendingUp className="text-brand-600 shrink-0 mt-0.5" size={22} />
          <div>
            <p className="font-semibold text-slate-800">
              {orderFC?.model_name ?? 'Exponential Smoothing'}
            </p>
            <p className="text-sm text-slate-600 mt-1">
              Auto-selected based on available data length.
              Trained on {m?.train_size} months, evaluated on the last {m?.test_size} months hold-out.
              Model upgrades to seasonal decomposition automatically when ≥ 24 months are available.
            </p>
          </div>
        </div>
      </div>

      {/* Metrics */}
      {m && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard label="MAE"  value={m.mae?.toLocaleString()} unit="orders" description="Mean Absolute Error" color="blue" />
          <MetricCard label="RMSE" value={m.rmse?.toLocaleString()} unit="orders" description="Root Mean Squared Error" color="orange" />
          <MetricCard label="MAPE" value={`${m.mape?.toFixed(1)}`} unit="%" description="Mean Absolute % Error" color="purple" />
          <MetricCard label="R²"   value={m.r2} unit="" description="Goodness of fit (1 = perfect)" color="green" />
        </div>
      )}

      {/* Forecast horizon selector */}
      <div className="flex items-center gap-3">
        <span className="text-sm font-medium text-slate-700">Forecast horizon:</span>
        {FORECAST_MONTHS_OPTIONS.map(n => (
          <button
            key={n}
            onClick={() => handleMonths(n)}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              months === n
                ? 'bg-brand-600 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {n} months
          </button>
        ))}
      </div>

      {/* Order volume forecast chart */}
      <div className="card">
        <p className="section-title">Monthly Order Volume — Historical & Forecast</p>
        <p className="text-xs text-slate-500 mb-4">
          Shaded area = 95% confidence interval. Dashed line separates historical from forecast.
        </p>
        <ResponsiveContainer width="100%" height={320}>
          <ComposedChart data={orderSeries}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
            <XAxis dataKey="year_month" tick={{ fontSize: 9 }} interval={3} />
            <YAxis tick={{ fontSize: 10 }} width={50} />
            <Tooltip
              formatter={(v, n) => [v ? Math.round(v).toLocaleString() : 'N/A', n]}
            />
            <Legend />
            {splitMonth && (
              <ReferenceLine
                x={splitMonth} stroke="#94a3b8" strokeDasharray="6 3"
                label={{ value: 'Forecast starts', position: 'top', fontSize: 10, fill: '#64748b' }}
              />
            )}
            <Area
              type="monotone" dataKey="upper_bound" fill="#bfdbfe" stroke="none"
              name="Upper bound" legendType="none"
            />
            <Area
              type="monotone" dataKey="lower_bound" fill="#ffffff" stroke="none"
              name="Lower bound" legendType="none"
            />
            <Line
              type="monotone" dataKey="actual"    stroke="#3b82f6" strokeWidth={2}
              dot={false} name="Actual" connectNulls={false}
            />
            <Line
              type="monotone" dataKey="predicted" stroke="#f59e0b" strokeWidth={2}
              dot={false} strokeDasharray="5 3" name="Predicted / Forecast"
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* Revenue forecast chart */}
      <div className="card">
        <p className="section-title">Monthly Revenue Forecast (BRL)</p>
        <ResponsiveContainer width="100%" height={280}>
          <ComposedChart data={revenueSeries}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
            <XAxis dataKey="year_month" tick={{ fontSize: 9 }} interval={3} />
            <YAxis tick={{ fontSize: 10 }} width={70} tickFormatter={v => `R$${(v/1000).toFixed(0)}k`} />
            <Tooltip formatter={(v, n) => [v ? `R$ ${v.toLocaleString()}` : 'N/A', n]} />
            <Legend />
            {splitMonth && (
              <ReferenceLine x={splitMonth} stroke="#94a3b8" strokeDasharray="6 3" />
            )}
            <Area type="monotone" dataKey="upper_bound" fill="#d1fae5" stroke="none" name="Upper bound" legendType="none" />
            <Area type="monotone" dataKey="lower_bound" fill="#ffffff" stroke="none" name="Lower bound" legendType="none" />
            <Line type="monotone" dataKey="actual"    stroke="#10b981" strokeWidth={2} dot={false} name="Actual Revenue" />
            <Line type="monotone" dataKey="predicted" stroke="#f59e0b" strokeWidth={2} dot={false} strokeDasharray="5 3" name="Forecast" />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* Forecast table */}
      <div className="card">
        <p className="section-title">Forecast Table — Next {months} Months</p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-slate-500 text-xs uppercase">
                <th className="text-left py-2 font-medium">Month</th>
                <th className="text-right py-2 font-medium">Predicted Orders</th>
                <th className="text-right py-2 font-medium">Lower Bound</th>
                <th className="text-right py-2 font-medium">Upper Bound</th>
              </tr>
            </thead>
            <tbody>
              {orderFC?.forecast?.map(row => (
                <tr key={row.year_month} className="border-b border-slate-50">
                  <td className="py-2.5 font-medium text-slate-700">{row.year_month}</td>
                  <td className="py-2.5 text-right text-brand-600 font-semibold">
                    {Math.round(row.predicted).toLocaleString()}
                  </td>
                  <td className="py-2.5 text-right text-slate-500">{Math.round(row.lower_bound).toLocaleString()}</td>
                  <td className="py-2.5 text-right text-slate-500">{Math.round(row.upper_bound).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Operational implications */}
      <div className="card">
        <p className="section-title">Operational Implications</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            { icon: BarChart2, title: 'Inventory Planning',  desc: 'Use order forecasts to pre-position stock for peak months.' },
            { icon: Activity,  title: 'Staffing Levels',     desc: 'Scale logistics & customer support to predicted demand spikes.' },
            { icon: Target,    title: 'Marketing Budgets',   desc: 'Allocate campaigns ahead of forecasted growth periods.' },
          ].map(({ icon: Icon, title, desc }) => (
            <div key={title} className="flex gap-3">
              <div className="bg-brand-50 rounded-lg p-2 h-fit shrink-0">
                <Icon size={18} className="text-brand-600" />
              </div>
              <div>
                <p className="font-semibold text-sm text-slate-800">{title}</p>
                <p className="text-xs text-slate-500 mt-1">{desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
