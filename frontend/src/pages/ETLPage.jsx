import { useEffect, useState, useRef } from 'react'
import { Play, RefreshCw, CheckCircle, XCircle, Clock } from 'lucide-react'
import LoadingSpinner from '../components/shared/LoadingSpinner'
import ErrorAlert from '../components/shared/ErrorAlert'
import { etlAPI } from '../services/api'

const STATUS_COLORS = {
  idle:      'bg-slate-100 text-slate-600',
  running:   'bg-blue-100  text-blue-700',
  completed: 'bg-green-100 text-green-700',
  failed:    'bg-red-100   text-red-700',
}

const STATUS_ICONS = {
  idle:      Clock,
  running:   RefreshCw,
  completed: CheckCircle,
  failed:    XCircle,
}

export default function ETLPage() {
  const [status,  setStatus]  = useState(null)
  const [report,  setReport]  = useState(null)
  const [running, setRunning] = useState(false)
  const [error,   setError]   = useState(null)
  const pollRef = useRef(null)

  const fetchStatus = async () => {
    try {
      const { data } = await etlAPI.getStatus()
      setStatus(data)
      if (data.status === 'completed') {
        clearInterval(pollRef.current)
        setRunning(false)
        loadReport()
      }
      if (data.status === 'failed') {
        clearInterval(pollRef.current)
        setRunning(false)
      }
    } catch (e) {
      setError(e.response?.data?.detail ?? e.message)
    }
  }

  const loadReport = async () => {
    try {
      const { data } = await etlAPI.getQualityReport()
      setReport(data)
    } catch { /* report may not exist yet */ }
  }

  useEffect(() => {
    fetchStatus()
    loadReport()
    return () => clearInterval(pollRef.current)
  }, [])

  const handleRun = async () => {
    try {
      setError(null)
      setRunning(true)
      await etlAPI.runPipeline()
      pollRef.current = setInterval(fetchStatus, 2000)
    } catch (e) {
      setRunning(false)
      setError(e.response?.data?.detail ?? e.message)
    }
  }

  const StatusIcon = status ? (STATUS_ICONS[status.status] ?? Clock) : Clock

  return (
    <div className="space-y-6 max-w-4xl">
      {error && <ErrorAlert message={error} />}

      {/* Control card */}
      <div className="card">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-800">ETL Pipeline</h2>
            <p className="text-sm text-slate-500 mt-1">
              Extracts all 9 Olist CSVs, merges, cleans, engineers features and saves to parquet.
            </p>
          </div>
          <button
            onClick={handleRun}
            disabled={running}
            className="btn-primary flex items-center gap-2 shrink-0"
          >
            {running
              ? <RefreshCw size={16} className="animate-spin" />
              : <Play size={16} />
            }
            {running ? 'Running…' : 'Run Pipeline'}
          </button>
        </div>

        {/* Status bar */}
        {status && (
          <div className="mt-5">
            <div className="flex items-center gap-3 mb-3">
              <span className={`badge ${STATUS_COLORS[status.status]}`}>
                <StatusIcon size={12} className="mr-1" />
                {status.status.toUpperCase()}
              </span>
              <span className="text-sm text-slate-600">{status.message}</span>
            </div>
            {/* Progress bar */}
            <div className="w-full bg-slate-100 rounded-full h-2">
              <div
                className="bg-brand-600 h-2 rounded-full transition-all duration-500"
                style={{ width: `${status.progress}%` }}
              />
            </div>
            <p className="text-xs text-slate-400 mt-1">{status.progress}% complete</p>
          </div>
        )}
      </div>

      {/* Pipeline steps diagram */}
      <div className="card">
        <p className="section-title">Pipeline Steps</p>
        <div className="flex items-center gap-2 flex-wrap">
          {['Extract (9 CSVs)', 'Merge Tables', 'Clean & Impute', 'Feature Engineering', 'Outlier Removal', 'Save Parquet'].map(
            (step, i, arr) => (
              <div key={step} className="flex items-center gap-2">
                <div className="bg-brand-50 border border-brand-200 text-brand-700 rounded-lg px-3 py-2 text-sm font-medium">
                  {i + 1}. {step}
                </div>
                {i < arr.length - 1 && <span className="text-slate-300 text-lg">→</span>}
              </div>
            )
          )}
        </div>
      </div>

      {/* Quality Report */}
      {report && (
        <div className="card">
          <p className="section-title">Data Quality Report</p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
            <div className="bg-slate-50 rounded-lg p-3 text-center">
              <p className="text-2xl font-bold text-brand-600">{report.total_orders?.toLocaleString()}</p>
              <p className="text-xs text-slate-500 mt-1">Total Orders</p>
            </div>
            <div className="bg-slate-50 rounded-lg p-3 text-center">
              <p className="text-sm font-semibold text-slate-700">{report.date_range?.start?.slice(0, 10)}</p>
              <p className="text-xs text-slate-500 mt-1">From</p>
            </div>
            <div className="bg-slate-50 rounded-lg p-3 text-center">
              <p className="text-sm font-semibold text-slate-700">{report.date_range?.end?.slice(0, 10)}</p>
              <p className="text-xs text-slate-500 mt-1">To</p>
            </div>
            <div className="bg-slate-50 rounded-lg p-3 text-center">
              <p className="text-sm font-semibold text-slate-700">{report.processed_at?.slice(0, 16)}</p>
              <p className="text-xs text-slate-500 mt-1">Processed At</p>
            </div>
          </div>

          {/* Raw table counts */}
          <p className="font-medium text-slate-700 mb-3 text-sm">Raw Table Sizes</p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100">
                  <th className="text-left py-2 text-slate-500 font-medium">Dataset</th>
                  <th className="text-right py-2 text-slate-500 font-medium">Rows</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(report.raw_table_counts ?? {}).map(([table, count]) => (
                  <tr key={table} className="border-b border-slate-50">
                    <td className="py-2 text-slate-700 capitalize">{table.replace('_', ' ')}</td>
                    <td className="py-2 text-right font-mono text-slate-600">{count?.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Missing values */}
          {Object.keys(report.missing_values ?? {}).length > 0 && (
            <>
              <p className="font-medium text-slate-700 mb-3 text-sm mt-6">Remaining Missing Values</p>
              <div className="space-y-2">
                {Object.entries(report.missing_values).map(([col, count]) => (
                  <div key={col} className="flex items-center gap-3">
                    <span className="text-slate-600 text-sm w-56 truncate">{col}</span>
                    <div className="flex-1 bg-slate-100 rounded h-1.5">
                      <div
                        className="bg-orange-400 h-1.5 rounded"
                        style={{ width: `${Math.min((count / report.total_orders) * 100 * 10, 100)}%` }}
                      />
                    </div>
                    <span className="text-slate-500 text-xs w-16 text-right">{count?.toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </>
          )}

          {/* Order statuses */}
          <p className="font-medium text-slate-700 mb-3 text-sm mt-6">Order Status Distribution</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {Object.entries(report.order_status_distribution ?? {}).map(([status, count]) => (
              <div key={status} className="bg-slate-50 rounded p-2 text-center">
                <p className="font-semibold text-slate-800 text-sm">{count?.toLocaleString()}</p>
                <p className="text-slate-500 text-xs capitalize">{status}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
