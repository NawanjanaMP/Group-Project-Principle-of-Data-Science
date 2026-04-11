import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ShoppingCart, DollarSign, Star, Truck,
  Users, Package, Clock, Tag, ArrowRight,
} from 'lucide-react'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, PieChart, Pie, Cell,
} from 'recharts'
import StatCard from '../components/shared/StatCard'
import LoadingSpinner from '../components/shared/LoadingSpinner'
import ErrorAlert from '../components/shared/ErrorAlert'
import { edaAPI } from '../services/api'

const PIE_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6']

export default function Home() {
  const [overview, setOverview]   = useState(null)
  const [trends,   setTrends]     = useState([])
  const [payments, setPayments]   = useState([])
  const [loading,  setLoading]    = useState(true)
  const [error,    setError]      = useState(null)

  useEffect(() => {
    Promise.all([
      edaAPI.getOverview(),
      edaAPI.getTrends(),
      edaAPI.getPayments(),
    ])
      .then(([ov, tr, py]) => {
        setOverview(ov.data)
        setTrends(tr.data.slice(-18))   // last 18 months
        setPayments(py.data)
      })
      .catch(e => setError(e.response?.data?.detail ?? e.message))
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <LoadingSpinner message="Loading dashboard…" />
  if (error)   return (
    <div className="space-y-4">
      <ErrorAlert message={error} />
      <p className="text-sm text-slate-500">
        Have you run the{' '}
        <Link to="/etl" className="text-brand-600 underline">ETL pipeline</Link> yet?
      </p>
    </div>
  )

  const fmt  = n => n?.toLocaleString() ?? '—'
  const fmtR = n => n ? `R$ ${(n / 1_000).toFixed(1)}k` : '—'

  return (
    <div className="space-y-6">
      {/* KPI row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Orders"    value={fmt(overview.total_orders)}    icon={ShoppingCart} color="blue"   subtitle="All time" />
        <StatCard title="Total Revenue"   value={fmtR(overview.total_revenue)}  icon={DollarSign}   color="green"  subtitle="BRL" />
        <StatCard title="Avg Review"      value={`${overview.avg_review_score} ★`} icon={Star}      color="orange" subtitle="Out of 5" />
        <StatCard title="On-Time Delivery" value={`${overview.on_time_delivery_rate}%`} icon={Truck} color="teal" subtitle="Delivered orders" />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Customers"       value={fmt(overview.total_customers)}   icon={Users}   color="purple" />
        <StatCard title="Avg Delivery"    value={`${overview.avg_delivery_days}d`} icon={Clock}  color="blue"   subtitle="Calendar days" />
        <StatCard title="Categories"      value={fmt(overview.total_categories)}  icon={Tag}     color="orange" />
        <StatCard title="Seller States"   value={fmt(overview.total_sellers)}     icon={Package} color="green"  subtitle="States active" />
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Monthly orders trend */}
        <div className="card lg:col-span-2">
          <p className="section-title">Monthly Order Volume</p>
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={trends}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="year_month" tick={{ fontSize: 11 }} interval={2} />
              <YAxis tick={{ fontSize: 11 }} width={50} />
              <Tooltip formatter={(v) => [v.toLocaleString(), 'Orders']} />
              <Line
                type="monotone" dataKey="order_count"
                stroke="#3b82f6" strokeWidth={2} dot={false}
                activeDot={{ r: 4 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Payment types pie */}
        <div className="card">
          <p className="section-title">Payment Methods</p>
          <ResponsiveContainer width="100%" height={200}>
            <PieChart>
              <Pie
                data={payments} dataKey="count" nameKey="payment_type"
                cx="50%" cy="50%" outerRadius={80}
                label={false} labelLine={false}
              >
                {payments.map((_, i) => (
                  <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip formatter={(v, n) => [v.toLocaleString(), n.replace(/_/g, ' ')]} />
            </PieChart>
          </ResponsiveContainer>
          {/* Custom legend — no overlap */}
          <div className="mt-3 space-y-1.5">
            {payments.map((p, i) => (
              <div key={p.payment_type} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: PIE_COLORS[i % PIE_COLORS.length] }} />
                  <span className="text-slate-600 capitalize">{p.payment_type.replace(/_/g, ' ')}</span>
                </div>
                <span className="font-medium text-slate-700">{p.percentage}%</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Quick links */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { to: '/etl',        label: 'ETL Pipeline',  desc: 'Run data pipeline & view quality report' },
          { to: '/eda',        label: 'EDA',           desc: 'Explore trends, reviews, geography' },
          { to: '/clustering', label: 'Clustering',    desc: 'RFM customer segmentation' },
          { to: '/forecasting',label: 'Forecasting',   desc: 'Order volume & revenue predictions' },
        ].map(({ to, label, desc }) => (
          <Link
            key={to} to={to}
            className="card hover:shadow-md hover:border-brand-200 transition-all group"
          >
            <p className="font-semibold text-slate-800 group-hover:text-brand-600 transition-colors">{label}</p>
            <p className="text-sm text-slate-500 mt-1">{desc}</p>
            <ArrowRight size={16} className="mt-3 text-brand-500 group-hover:translate-x-1 transition-transform" />
          </Link>
        ))}
      </div>
    </div>
  )
}
