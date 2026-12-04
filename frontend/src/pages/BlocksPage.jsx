import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { apiErrorMessage } from '../lib/apiError'
import { useAuth } from '../lib/auth'
import { ADMIN_ROLES } from '../lib/roles'

import { Notice } from '../features/_shared'
import AdminBlocks from '../features/blocks/AdminBlocks'
import TeacherBlocks from '../features/blocks/TeacherBlocks'
import { PAGE_COPY } from '../features/blocks/blocks.config'
import PageHero from '../components/shell/PageHero'

// Other pages (the control center) open the same dialog from here.
export { default as BlockDialog } from '../features/blocks/BlockDialog'

/**
 * Blocking accounts, with the reason the blocked person is shown when they try to get in.
 * Head office blocks a teacher (their assistants too) or a student on the whole platform, and can lift any block —
 * a teacher's own included. A teacher blocks a student in their own space only.
 */
export default function BlocksPage() {
  const { user } = useAuth()
  const admin = ADMIN_ROLES.includes(user?.role)
  const [flash, setFlash] = useState({ ok: '', error: '' })
  const say = (ok) => setFlash({ ok, error: '' })
  const fail = (e, fallback) => setFlash({ ok: '', error: apiErrorMessage(e, fallback) })
  if (!admin && user?.role !== 'TEACHER') return <Navigate to="/app" replace />

  return (
    <div className="space-y-4">
      <PageHero {...PAGE_COPY[admin ? 'admin' : 'teacher']} />
      <Notice tone="danger">{flash.error}</Notice>
      <Notice tone="success">{flash.ok}</Notice>
      {admin ? <AdminBlocks say={say} fail={fail} /> : <TeacherBlocks say={say} fail={fail} />}
    </div>
  )
}
