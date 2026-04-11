import { useEffect, useState } from 'react'
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, PieChart, Pie, Cell,
} from 'recharts'
import LoadingSpinner from '../components/shared/LoadingSpinner'
import ErrorAlert from '../components/shared/ErrorAlert'
import { edaAPI } from '../services/api'

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4']

function ChartCard({ title, subtitle, children }) {
  return (
    <div className="card">
      <div className="mb-4">
        <p className="section-title mb-0">{title}</p>
        {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
      </div>
      {children}
    </div>
  )
}

export default function EDAPage() {
  const [trends,    setTrends]    = useState([])
  const [reviews,   setReviews]   = useState([])
  const [payments,  setPayments]  = useState([])
  const [categories,setCategories]= useState([])
  const [states,    setStates]    = useState([])
  const [delivery,  setDelivery]  = useState(null)
  const [dow,       setDow]       = useState([])
  const [loading,   setLoading]   = useState(true)
  const [error,     setError]     = useState(null)

  useEffect(() => {
    Promise.all([
      edaAPI.getTrends(),
      edaAPI.getReviews(),
      edaAPI.getPayments(),
      edaAPI.getCategories(12),
      edaAPI.getStates(),
      edaAPI.getDelivery(),
      edaAPI.getDow(),
    ])
      .then(([tr, rv, py, cat, st, dl, dw]) => {
        setTrends(tr.data)
        setReviews(rv.data)
        setPayments(py.data)
        setCategories(cat.data)
        setStates(st.data.slice(0, 15))
        setDelivery(dl.data)
        setDow(dw.data)
      })
      .catch(e => setError(e.response?.data?.detail ?? e.message))
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <LoadingSpinner message="Running EDA analysis…" />
  if (error)   return <ErrorAlert message={error} />

  const fmtK = v => v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v

  return (
    <div className="space-y-6">

      {/* Row 1: Monthly trends + Revenue */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartCard title="Monthly Order Volume" subtitle="Orders placed per month (2016–2018)">
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={trends}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="year_month" tick={{ fontSize: 10 }} interval={3} />
              <YAxis tick={{ fontSize: 10 }} width={45} tickFormatter={fmtK} />
              <Tooltip formatter={v => [v.toLocaleString(), 'Orders']} />
              <Line type="monotone" dataKey="order_count" stroke="#3b82f6" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Monthly Revenue (BRL)" subtitle="Total order value per month">
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={trends}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="year_month" tick={{ fontSize: 10 }} interval={3} />
              <YAxis tick={{ fontSize: 10 }} width={55} tickFormatter={v => `R$${(v/1000).toFixed(0)}k`} />
              <Tooltip formatter={v => [`R$ ${v.toLocaleString()}`, 'Revenue']} />
              <Bar dataKey="revenue" fill="#10b981" radius={[2,2,0,0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* Row 2: Reviews + Payments */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartCard title="Review Score Distribution" subtitle="Customer satisfaction (1–5 stars)">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={reviews}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="score" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 10 }} tickFormatter={fmtK} />
              <Tooltip formatter={v => [v.toLocaleString(), 'Reviews']} />
              <Bar dataKey="count" fill="#f59e0b" radius={[4,4,0,0]}>
                {reviews.map((_, i) => (
                  <Cell key={i} fill={['#ef4444','#f97316','#f59e0b','#84cc16','#22c55e'][i]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Payment Methods" subtitle="Order count by payment type">
          <ResponsiveContainer width="100%" height={180}>
            <PieChart>
              <Pie
                data={payments} dataKey="count" nameKey="payment_type"
                cx="50%" cy="50%" outerRadius={80} innerRadius={38}
                label={false} labelLine={false}
              >
                {payments.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
              </Pie>
              <Tooltip formatter={(v, n) => [v.toLocaleString(), n.replace(/_/g, ' ')]} />
            </PieChart>
          </ResponsiveContainer>
          {/* Custom legend — prevents label overlap */}
          <div className="mt-3 space-y-1.5">
            {payments.map((p, i) => (
              <div key={p.payment_type} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: COLORS[i % COLORS.length] }} />
                  <span className="text-slate-600 capitalize">{p.payment_type.replace(/_/g, ' ')}</span>
                </div>
                <span className="font-medium text-slate-700">{p.percentage}%</span>
              </div>
            ))}
          </div>
        </ChartCard>
      </div>

      {/* Row 3: Top categories */}
      <ChartCard title="Top 12 Categories by Revenue" subtitle="Total BRL revenue per product category">
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={categories} layout="vertical">
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
            <XAxis type="number" tick={{ fontSize: 10 }} tickFormatter={v => `R$${(v/1000).toFixed(0)}k`} />
            <YAxis type="category" dataKey="category" width={140} tick={{ fontSize: 11 }} />
            <Tooltip formatter={v => [`R$ ${v.toLocaleString()}`, 'Revenue']} />
            <Bar dataKey="revenue" fill="#8b5cf6" radius={[0,4,4,0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* Row 4: States + Day of week */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartCard title="Customers by State" subtitle="Top 15 Brazilian states">
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={states} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 10 }} tickFormatter={fmtK} />
              <YAxis type="category" dataKey="state" width={35} tick={{ fontSize: 11 }} />
              <Tooltip formatter={v => [v.toLocaleString(), 'Customers']} />
              <Bar dataKey="customer_count" fill="#06b6d4" radius={[0,4,4,0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Orders by Day of Week" subtitle="When do customers order?">
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={dow}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="day" tick={{ fontSize: 10 }} tickFormatter={d => d.slice(0,3)} />
              <YAxis tick={{ fontSize: 10 }} tickFormatter={fmtK} />
              <Tooltip formatter={v => [v.toLocaleString(), 'Orders']} />
              <Bar dataKey="order_count" fill="#3b82f6" radius={[4,4,0,0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* Row 5: Delivery performance */}
      {delivery && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="card">
            <p className="section-title">Delivery Performance</p>
            <div className="space-y-4">
              {[
                { label: 'Avg Delivery Days',    value: `${delivery.avg_delivery_days} days` },
                { label: 'Median Delivery Days', value: `${delivery.median_delivery_days} days` },
                { label: 'On-Time Rate',         value: `${delivery.on_time_rate}%` },
                { label: 'Late Rate',            value: `${delivery.late_rate}%` },
              ].map(({ label, value }) => (
                <div key={label} className="flex justify-between items-center">
                  <span className="text-sm text-slate-600">{label}</span>
                  <span className="font-semibold text-slate-800">{value}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="card lg:col-span-2">
            <p className="section-title">Delivery Time Distribution</p>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={delivery.delivery_distribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="bucket" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 10 }} tickFormatter={fmtK} />
                <Tooltip formatter={v => [v.toLocaleString(), 'Orders']} />
                <Bar dataKey="count" fill="#10b981" radius={[4,4,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  )
}
