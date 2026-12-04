import { useEffect, useRef, useState } from 'react'
import { Plus } from 'lucide-react'
import api from '../lib/api'
import { useAction, useResource } from '../hooks/useResource'
import { ErrorState, Skeleton } from '../components/ui'
import { FilterChips, Notice } from '../features/_shared'
import BundleForm from '../features/bundles/BundleForm'
import BundleMembers from '../features/bundles/BundleMembers'
import PackageCodes from '../features/bundles/PackageCodes'
import PackageSubscribers from '../features/bundles/PackageSubscribers'
import { blankBundle, blankMember, bundleBody } from '../features/bundles/bundles.config'
import PageHero from '../components/shell/PageHero'

/**
 * Head office: teacher packages (باقات المدرسين). Each package lists its teachers in order; a teacher is linked
 * to their teacher space so the package page can show their videos and send students to their courses. A
 * teacher without a space yet still appears (subject + photo) with a "coming soon" page link.
 */
export default function Bundles({ embedded = false }) {
  const bundles = useResource('/bundles')
  const academies = useResource('/academies', { initial: [] })
  const [form, setForm] = useState(null)
  const [done, setDone] = useState('')
  // The package to show once the list comes back: the one just saved, else the first.
  const wantedSlug = useRef(null)

  useEffect(() => {
    if (!bundles.data) return
    const pick = bundles.data.find((b) => b.slug === wantedSlug.current) || bundles.data[0]
    setForm(pick ? structuredClone(pick) : blankBundle())
  }, [bundles.data])

  const reloadShowing = (slug) => { wantedSlug.current = slug ?? null; return bundles.reload() }
  const save = useAction(
    () => (form.id ? api.put(`/bundles/${form.id}`, bundleBody(form)) : api.post('/bundles', bundleBody(form))),
    { onSuccess: (saved) => { reloadShowing(saved.slug); setDone('اتحفظت الباقة') } },
  )
  const destroy = useAction(() => api.delete(`/bundles/${form.id}`), {
    onSuccess: () => { reloadShowing(); setDone('اتحذفت الباقة') },
  })

  if (!bundles.data || !form) {
    return bundles.error && !bundles.loading
      ? <div className="card"><ErrorState message={bundles.error} onRetry={bundles.reload} /></div>
      : <div className="space-y-4" role="status" aria-label="جارٍ تحميل الباقات"><Skeleton className="h-10 w-64" /><Skeleton className="h-96 w-full" /></div>
  }

  const clearMessages = () => { setDone(''); save.clearError(); destroy.clearError() }
  const show = (bundle) => { setForm(bundle); clearMessages() }
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }))
  const setMember = (i, patch) => setForm((f) => ({ ...f, members: f.members.map((m, j) => (j === i ? { ...m, ...patch } : m)) }))
  const moveMember = (i, d) => setForm((f) => { const m = [...f.members]; [m[i], m[i + d]] = [m[i + d], m[i]]; return { ...f, members: m } })
  const removeMember = (i) => setForm((f) => ({ ...f, members: f.members.filter((_, j) => j !== i) }))
  const addMember = () => setForm((f) => ({ ...f, members: [...f.members, blankMember()] }))
  const linkAcademy = (i, id) => {
    const a = academies.data.find((x) => String(x.id) === id)
    setMember(i, { academyId: a ? a.id : null, ...(a && !form.members[i].subject ? { subject: a.subject || '' } : {}) })
  }
  const onSave = () => { setDone(''); destroy.clearError(); save.run() }
  const onDelete = () => {
    if (!form.id || !window.confirm(`حذف «${form.name}»؟ الباقة هتختفي من الصفحة الرئيسية.`)) return
    setDone(''); save.clearError(); destroy.run()
  }
  const salesChanged = () => reloadShowing(form.slug)
  const newButton = <button type="button" className={embedded ? 'btn-soft' : 'btn-primary'} onClick={() => show(blankBundle())}><Plus size={17} aria-hidden="true" />باقة جديدة</button>

  return (
    <div className="space-y-6">
      {embedded
        ? <div className="flex justify-end">{newButton}</div>
        : <PageHero title="باقات المدرسين" actions={newButton}
          description="مجموعة مدرسين بيظهروا مع بعض في كارت واحد على الصفحة الرئيسية، ولهم صفحة باقة خاصة." />}

      {bundles.data.length > 0 && (
        <FilterChips label="الباقات" value={form.id}
          onChange={(id) => show(structuredClone(bundles.data.find((b) => b.id === id)))}
          options={bundles.data.map((b) => ({ value: b.id, label: `${b.name}${b.published ? '' : ' · مخفية'}` }))} />
      )}

      <Notice tone="danger">{save.error || destroy.error}</Notice>
      <Notice tone="warning">{academies.error && 'تعذّر تحميل صفحات المدرسين، فمش هتقدر تربط مدرس بصفحته دلوقتي.'}</Notice>
      <Notice tone="success">{done}</Notice>

      <div className="grid items-start gap-6 xl:grid-cols-[0.8fr_1.2fr]">
        <BundleForm form={form} set={set} saving={save.pending} deleting={destroy.pending} onSave={onSave} onDelete={onDelete} />
        <BundleMembers members={form.members} academies={academies.data} onAdd={addMember} onChange={setMember}
          onLink={linkAcademy} onMove={moveMember} onRemove={removeMember} />
      </div>

      {form.id && (
        <div className="space-y-8 border-t border-ink-200 pt-6">
          <PackageCodes bundle={form} onChange={salesChanged} />
          <PackageSubscribers bundle={form} onChange={salesChanged} />
        </div>
      )}
    </div>
  )
}
