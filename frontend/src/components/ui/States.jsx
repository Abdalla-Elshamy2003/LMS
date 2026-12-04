import { AlertTriangle, RotateCw } from 'lucide-react'

export function Spinner({ className = '' }) {
  return <span role="status" aria-label="جارٍ التحميل" className={`inline-block h-6 w-6 animate-spin rounded-full border-2 border-brand-200 border-t-brand-600 ${className}`} />
}

export function PageLoader() {
  return <div className="flex items-center justify-center py-24"><Spinner className="h-8 w-8" /></div>
}

/** Placeholder blocks shaped like the content that is loading. */
export function Skeleton({ className = 'h-4 w-full' }) {
  return <span aria-hidden="true" className={`skeleton block ${className}`} />
}

export function SkeletonList({ rows = 4, className = 'h-16' }) {
  return (
    <div className="space-y-3" role="status" aria-label="جارٍ التحميل">
      {Array.from({ length: rows }, (_, i) => <Skeleton key={i} className={`w-full ${className}`} />)}
    </div>
  )
}

/**
 * Nothing here yet. Says what belongs in this place and, when there is one, the action that fills it.
 * `art` is an optional illustration (see lib/illustrations.js).
 */
export function EmptyState({ icon: Icon, art, title, hint, action }) {
  return (
    <div className="flex flex-col items-center justify-center px-4 py-14 text-center">
      {art
        ? <img src={art} alt="" width="200" height="150" loading="lazy" decoding="async" className="mb-4 h-36 w-auto object-contain" />
        : Icon && <div className="mb-4 rounded-2xl bg-brand-50 p-4 text-brand-600"><Icon size={28} aria-hidden="true" /></div>}
      <p className="font-display text-lg font-bold text-ink-900">{title}</p>
      {hint && <p className="mt-1 max-w-sm text-sm text-ink-500">{hint}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

/** A failed load: names the problem and offers the way back. */
export function ErrorState({ message = 'تعذّر تحميل البيانات.', onRetry }) {
  return (
    <div role="alert" className="flex flex-col items-center justify-center px-4 py-12 text-center">
      <div className="mb-3 rounded-2xl bg-rose-50 p-3 text-rose-700"><AlertTriangle size={24} aria-hidden="true" /></div>
      <p className="font-semibold text-ink-900">{message}</p>
      {onRetry && <button type="button" onClick={onRetry} className="btn-soft btn-sm mt-4"><RotateCw size={14} aria-hidden="true" />إعادة المحاولة</button>}
    </div>
  )
}

/** Renders the right state for a `useResource` result, then the content. */
export function Resource({ resource, skeleton, empty, isEmpty, children }) {
  const { data, loading, error, reload } = resource
  if (loading && data == null) return skeleton || <PageLoader />
  if (error && data == null) return <ErrorState message={error} onRetry={reload} />
  if (empty && (isEmpty ? isEmpty(data) : Array.isArray(data) && data.length === 0)) return empty
  return children(data)
}
