import { AlertCircle } from 'lucide-react'

export default function ErrorAlert({ message }) {
  return (
    <div className="flex items-start gap-3 bg-red-50 border border-red-200 text-red-700 rounded-lg p-4">
      <AlertCircle size={18} className="shrink-0 mt-0.5" />
      <p className="text-sm">{message ?? 'An unexpected error occurred.'}</p>
    </div>
  )
}
