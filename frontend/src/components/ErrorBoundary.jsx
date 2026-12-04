import { Component } from 'react'
import { RotateCw } from 'lucide-react'
import BoardNotice from './BoardNotice'
import { reportError } from '../lib/monitoring'

const RELOADED_KEY = 'manarah_chunk_reload'

/** After a new release the old page may ask for script files that no longer exist; a reload fetches the new ones. */
const isStaleRelease = (error) => /dynamically imported module|Importing a module script failed|Loading chunk|ChunkLoadError/i
  .test(String(error?.message || error))

/**
 * Catches a screen that crashes while rendering: reports it, and shows a way back instead of a blank white page.
 * A crash caused by a new release (stale script files) reloads the page once by itself.
 */
export default class ErrorBoundary extends Component {
  state = { error: null }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    if (isStaleRelease(error)) {
      // At most one automatic reload a minute: if the reload doesn't help, the message shows instead of a loop.
      try {
        const last = Number(sessionStorage.getItem(RELOADED_KEY) || 0)
        if (Date.now() - last > 60_000) { sessionStorage.setItem(RELOADED_KEY, String(Date.now())); location.reload(); return }
      } catch { /* fall through to the message */ }
    }
    reportError(error, { componentStack: info?.componentStack })
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <BoardNotice title="حصلت مشكلة في الصفحة دي" text="اتسجّلت عندنا وهنصلحها. جرّب تحدّث الصفحة، ولو المشكلة فضلت ارجع للرئيسية.">
        <button type="button" className="btn-primary" onClick={() => location.reload()}><RotateCw size={16} aria-hidden="true" />تحديث الصفحة</button>
        <a href="/" className="btn-ghost">الرئيسية</a>
      </BoardNotice>
    )
  }
}
