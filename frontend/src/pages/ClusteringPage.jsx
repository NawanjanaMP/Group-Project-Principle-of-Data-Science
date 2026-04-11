import { useEffect, useState } from 'react'
import {
  ScatterChart, Scatter, XAxis, YAxis, ZAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, LineChart, Line, Legend,
} from 'recharts'
import LoadingSpinner from '../components/shared/LoadingSpinner'
import ErrorAlert from '../components/shared/ErrorAlert'
import StatCard from '../components/shared/StatCard'
import { clusteringAPI } from '../services/api'
import { Users, TrendingDown, DollarSign, Repeat, Play, RefreshCw } from 'lucide-react'

const SEGMENT_COLORS = {
  'Champions':       '#22c55e',
  'Loyal Customers': '#3b82f6',
  'At Risk':         '#f59e0b',
  'New Customers':   '#8b5cf6',
  'Lost Customers':  '#ef4444',
}

function segColor(label) {
  return SEGMENT_COLORS[label] ?? '#94a3b8'
}

function SectionSpinner({ message }) {
  return (
    <div className="flex items-center justify-center gap-3 py-12 text-slate-500">
      <RefreshCw size={18} className="animate-spin text-brand-500" />
      <span className="text-sm">{message}</span>
    </div>
  )
}

export default function ClusteringPage() {
  // RFM stats — loads immediately (fast, just reads parquet stats)
  const [rfmStats,     setRfmStats]     = useState(null)
  const [rfmLoading,   setRfmLoading]   = useState(true)
  const [rfmError,     setRfmError]     = useState(null)

  // Elbow — user-triggered
  const [elbow,        setElbow]        = useState(null)
  const [elbowLoading, setElbowLoading] = useState(false)
  const [elbowError,   setElbowError]   = useState(null)

  // KMeans — user-triggered
  const [kmeans,       setKmeans]       = useState(null)
  const [kmeansLoading,setKmeansLoading]= useState(false)
  const [kmeansError,  setKmeansError]  = useState(null)
  const [k,            setK]            = useState(4)

  // Load RFM stats on mount (cached after first ETL run — fast)
  useEffect(() => {
    clusteringAPI.getRFMStats()
      .then(({ data }) => setRfmStats(data))
      .catch(e => setRfmError(e.response?.data?.detail ?? e.message))
      .finally(() => setRfmLoading(false))
  }, [])

  const runElbow = () => {
    setElbowLoading(true)
    setElbowError(null)
    clusteringAPI.getElbow(10)
      .then(({ data }) => setElbow(data))
      .catch(e => setElbowError(e.response?.data?.detail ?? e.message))
      .finally(() => setElbowLoading(false))
  }

  const runKMeans = (clusters = k) => {
    setKmeansLoading(true)
    setKmeansError(null)
    clusteringAPI.getKMeans(clusters)
      .then(({ data }) => setKmeans(data))
      .catch(e => setKmeansError(e.response?.data?.detail ?? e.message))
      .finally(() => setKmeansLoading(false))
  }

  const handleK = (n) => {
    setK(n)
    runKMeans(n)
  }

  // Group scatter points by segment for Recharts
  const bySegment = {}
  kmeans?.scatter_points?.forEach(p => {
    if (!bySegment[p.segment_label]) bySegment[p.segment_label] = []
    bySegment[p.segment_label].push(p)
  })

  return (
    <div className="space-y-6">

      {/* ── RFM Overview ── */}
      {rfmLoading && <LoadingSpinner message="Loading RFM statistics…" />}
      {rfmError   && <ErrorAlert message={rfmError} />}
      {rfmStats   && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Unique Customers"   value={rfmStats.total_customers?.toLocaleString()} icon={Users}       color="blue" />
          <StatCard title="Avg Recency (days)" value={rfmStats.avg_recency}                       icon={TrendingDown} color="orange" subtitle="Since last order" />
          <StatCard title="Avg Frequency"      value={rfmStats.avg_frequency}                     icon={Repeat}      color="purple" subtitle="Orders per customer" />
          <StatCard title="Avg Spend (BRL)"    value={`R$ ${rfmStats.avg_monetary?.toLocaleString()}`} icon={DollarSign} color="green" />
        </div>
      )}

      {/* ── Elbow + K-selector ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="card">
          <div className="flex items-center justify-between mb-1">
            <p className="section-title mb-0">Elbow Curve</p>
            {!elbow && !elbowLoading && (
              <button onClick={runElbow} className="btn-primary flex items-center gap-1.5 text-xs py-1.5 px-3">
                <Play size={12} /> Compute
              </button>
            )}
            {elbowLoading && (
              <span className="text-xs text-slate-500 flex items-center gap-1">
                <RefreshCw size={12} className="animate-spin" /> Running…
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mb-3">Results are cached — only computed once.</p>

          {elbowError && <ErrorAlert message={elbowError} />}

          {elbowLoading && <SectionSpinner message="Computing elbow (≈ 30 s first run)…" />}

          {elbow && (
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={elbow}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="k" tick={{ fontSize: 11 }} />
                <YAxis yAxisId="left"  tick={{ fontSize: 10 }} width={55} tickFormatter={v => (v/1000).toFixed(0)+'k'} />
                <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10 }} domain={[0, 1]} />
                <Tooltip />
                <Line yAxisId="left"  type="monotone" dataKey="inertia"    stroke="#3b82f6" strokeWidth={2} dot={{ r: 3 }} name="Inertia" />
                <Line yAxisId="right" type="monotone" dataKey="silhouette" stroke="#10b981" strokeWidth={2} dot={{ r: 3 }} name="Silhouette" />
                <Legend />
              </LineChart>
            </ResponsiveContainer>
          )}

          {!elbow && !elbowLoading && (
            <div className="flex items-center justify-center py-10 text-slate-400 text-sm border-2 border-dashed border-slate-100 rounded-lg">
              Click Compute to run elbow analysis
            </div>
          )}

          {/* K selector */}
          <div className="mt-4">
            <label className="text-sm font-medium text-slate-700">Select K and run clustering</label>
            <div className="flex gap-2 mt-2 flex-wrap">
              {[2, 3, 4, 5, 6].map(n => (
                <button
                  key={n}
                  onClick={() => handleK(n)}
                  disabled={kmeansLoading}
                  className={`w-10 h-10 rounded-lg text-sm font-semibold transition-colors disabled:opacity-50 ${
                    k === n && kmeans
                      ? 'bg-brand-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
            {!kmeans && !kmeansLoading && (
              <p className="text-xs text-slate-400 mt-2">Click a number above to run K-Means.</p>
            )}
          </div>
        </div>

        {/* ── Segment summary table ── */}
        <div className="card lg:col-span-2">
          <p className="section-title">Customer Segments {kmeans ? `— K=${k}` : ''}</p>

          {kmeansError  && <ErrorAlert message={kmeansError} />}
          {kmeansLoading && <SectionSpinner message="Running K-Means (cached after first run)…" />}

          {!kmeans && !kmeansLoading && (
            <div className="flex items-center justify-center py-16 text-slate-400 text-sm border-2 border-dashed border-slate-100 rounded-lg">
              Select K on the left to run clustering
            </div>
          )}

          {kmeans && !kmeansLoading && (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 text-slate-500 text-xs uppercase">
                      <th className="text-left py-2 font-medium">Segment</th>
                      <th className="text-right py-2 font-medium">Count</th>
                      <th className="text-right py-2 font-medium">Share</th>
                      <th className="text-right py-2 font-medium">Avg Recency</th>
                      <th className="text-right py-2 font-medium">Avg Freq</th>
                      <th className="text-right py-2 font-medium">Avg Spend</th>
                    </tr>
                  </thead>
                  <tbody>
                    {kmeans.cluster_summary?.map(row => (
                      <tr key={row.cluster} className="border-b border-slate-50">
                        <td className="py-2.5">
                          <span className="inline-flex items-center gap-1.5 font-medium" style={{ color: segColor(row.segment_label) }}>
                            <span className="w-2 h-2 rounded-full inline-block" style={{ background: segColor(row.segment_label) }} />
                            {row.segment_label}
                          </span>
                        </td>
                        <td className="py-2.5 text-right text-slate-700">{row.count?.toLocaleString()}</td>
                        <td className="py-2.5 text-right text-slate-500">{row.percentage}%</td>
                        <td className="py-2.5 text-right text-slate-700">{row.avg_recency}d</td>
                        <td className="py-2.5 text-right text-slate-700">{row.avg_frequency}</td>
                        <td className="py-2.5 text-right text-slate-700">R$ {row.avg_monetary?.toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Share bar */}
              <div className="mt-4 flex rounded-full overflow-hidden h-3">
                {kmeans.cluster_summary?.map(row => (
                  <div
                    key={row.cluster}
                    style={{ width: `${row.percentage}%`, background: segColor(row.segment_label) }}
                    title={`${row.segment_label}: ${row.percentage}%`}
                  />
                ))}
              </div>
              <div className="flex flex-wrap gap-3 mt-2">
                {kmeans.cluster_summary?.map(row => (
                  <span key={row.cluster} className="flex items-center gap-1 text-xs text-slate-600">
                    <span className="w-2 h-2 rounded-full" style={{ background: segColor(row.segment_label) }} />
                    {row.segment_label}
                  </span>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* ── RFM Scatter ── */}
      {kmeans && !kmeansLoading && (
        <div className="card">
          <p className="section-title">RFM Scatter — Recency vs Monetary (sample 1,500)</p>
          <p className="text-xs text-slate-500 mb-4">Bubble size = Frequency. Each colour = one customer segment.</p>
          <ResponsiveContainer width="100%" height={320}>
            <ScatterChart>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="recency"   name="Recency (days)" tick={{ fontSize: 10 }}
                label={{ value: 'Recency (days)', position: 'insideBottom', offset: -5 }} />
              <YAxis dataKey="monetary"  name="Monetary (BRL)" tick={{ fontSize: 10 }} width={70}
                label={{ value: 'Monetary (BRL)', angle: -90, position: 'insideLeft' }} />
              <ZAxis dataKey="frequency" range={[20, 200]} name="Frequency" />
              <Tooltip cursor={{ strokeDasharray: '3 3' }} content={({ payload }) => {
                if (!payload?.length) return null
                const d = payload[0]?.payload
                return (
                  <div className="bg-white border border-slate-200 rounded-lg p-3 shadow text-xs space-y-1">
                    <p className="font-semibold" style={{ color: segColor(d.segment_label) }}>{d.segment_label}</p>
                    <p>Recency: {d.recency} days</p>
                    <p>Frequency: {d.frequency}</p>
                    <p>Monetary: R$ {d.monetary}</p>
                  </div>
                )
              }} />
              {Object.entries(bySegment).map(([label, points]) => (
                <Scatter key={label} name={label} data={points} fill={segColor(label)} fillOpacity={0.6} />
              ))}
              <Legend />
            </ScatterChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* ── Business interpretation ── */}
      <div className="card">
        <p className="section-title">Business Interpretation</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            { label: 'Champions',       c: '#22c55e', action: 'Reward & upsell — they buy often and recently.' },
            { label: 'Loyal Customers', c: '#3b82f6', action: 'Loyalty programme — high frequency, good value.' },
            { label: 'At Risk',         c: '#f59e0b', action: 'Win-back campaign — used to buy but fading.' },
            { label: 'New Customers',   c: '#8b5cf6', action: 'Onboarding flow — first-time buyers to nurture.' },
            { label: 'Lost Customers',  c: '#ef4444', action: 'Re-engagement email or accept churn.' },
          ].map(({ label, c, action }) => (
            <div key={label} className="border-l-4 pl-3 py-1" style={{ borderColor: c }}>
              <p className="font-semibold text-sm" style={{ color: c }}>{label}</p>
              <p className="text-xs text-slate-600 mt-1">{action}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
