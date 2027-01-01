import { useEffect, useRef, useState } from 'react'
import { Plus } from 'lucide-react'
import api from '../lib/api'
import { useAction, useResource } from '../hooks/useResource'
import { ErrorState, Skeleton } from '../components/ui'
import { ConfirmDialog, FilterChips, Notice, useConfirm } from '../features/_shared'
import BundleForm from '../features/bundles/BundleForm'
import BundleMembers from '../features/bundles/BundleMembers'
import PackageCodes from '../features/bundles/PackageCodes'
import PackageSubscribers from '../features/bundles/PackageSubscribers'
import { blankBundle, blankMember, bundleBody, bundleChanged, bundleProblem } from '../features/bundles/bundles.config'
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
  const [problem, setProblem] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [ask, dialog] = useConfirm()
  // The package to show once the list comes back: the one just saved, else the first. `undefined`: a code or a
  // subscriber changed, so the list is fresh but the form keeps what is being typed in it.
  const wantedSlug = useRef(null)

  useEffect(() => {
    if (!bundles.data || wantedSlug.current === undefined) return
    const pick = bundles.data.find((b) => b.slug === wantedSlug.current) || bundles.data[0]
    setForm(pick ? structuredClone(pick) : blankBundle())
    wantedSlug.current = undefined
  }, [bundles.data])

  const reloadShowing = (slug) => { wantedSlug.current = slug ?? null; return bundles.reload() }
  const save = useAction(
    () => (form.id ? api.put(`/bundles/${form.id}`, bundleBody(form)) : api.post('/bundles', bundleBody(form))),
    { onSuccess: (saved) => { reloadShowing(saved.slug); setDone('اتحفظت الباقة') } },
  )
  const destroy = useAction(() => api.delete(`/bundles/${form.id}`, { params: { confirm: true } }), {
    onSuccess: () => { setDeleting(false); reloadShowing(); setDone('اتحذفت الباقة') },
  })

  if (!bundles.data || !form) {
    return bundles.error && !bundles.loading
      ? <div className="card"><ErrorState message={bundles.error} onRetry={bundles.reload} /></div>
      : <div className="space-y-4" role="status" aria-label="جارٍ تحميل الباقات"><Skeleton className="h-10 w-64" /><Skeleton className="h-96 w-full" /></div>
  }

  const saved = bundles.data.find((b) => b.id === form.id)
  const clearMessages = () => { setDone(''); setProblem(''); save.clearError(); destroy.clearError() }
  const open = (bundle) => { setForm(bundle); clearMessages() }
  const show = (bundle) => {
    if (!bundleChanged(form, saved || blankBundle())) { open(bundle); return }
    ask({ title: 'تسيب التعديلات؟', text: `فيه تعديلات في «${form.name || 'الباقة الجديدة'}» لسه ما اتحفظتش.`, label: 'سيبها وافتح التانية', onConfirm: () => open(bundle) })
  }
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }))
  const setMember = (i, patch) => setForm((f) => ({ ...f, members: f.members.map((m, j) => (j === i ? { ...m, ...patch } : m)) }))
  const moveMember = (i, d) => setForm((f) => { const m = [...f.members]; [m[i], m[i + d]] = [m[i + d], m[i]]; return { ...f, members: m } })
  const removeMember = (i) => setForm((f) => ({ ...f, members: f.members.filter((_, j) => j !== i) }))
  const addMember = () => setForm((f) => ({ ...f, members: [...f.members, blankMember()] }))
  const linkAcademy = (i, id) => {
    const a = academies.data.find((x) => String(x.id) === id)
    setMember(i, { academyId: a ? a.id : null, ...(a && !form.members[i].subject ? { subject: a.subject || '' } : {}) })
  }
  const onSave = () => {
    clearMessages()
    const found = bundleProblem(form)
    if (found) setProblem(found)
    else save.run()
  }
  const onDelete = () => { clearMessages(); setDeleting(true) }
  const salesChanged = () => bundles.reload()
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

      {dialog}
      {deleting && (
        <ConfirmDialog title={`تحذف «${form.name}»؟`} confirmLabel="احذف الباقة" pending={destroy.pending} error={destroy.error} onConfirm={() => destroy.run()} onClose={() => setDeleting(false)}>
          <p>الباقة هتختفي من الموقع، وأكوادها واشتراكات طلابها هتتلغى. الكورسات اللي الطالب مشترك فيها بطريقة تانية هتفضل مفتوحة له.</p>
        </ConfirmDialog>
      )}
      <Notice tone="danger">{problem || save.error}</Notice>
      <Notice tone="warning">{academies.error && 'تعذّر تحميل صفحات المدرسين، فمش هتقدر تربط مدرس بصفحته دلوقتي.'}</Notice>
      <Notice tone="success">{done}</Notice>

      <div className="grid items-start gap-6 xl:grid-cols-[0.8fr_1.2fr]">
        <BundleForm form={form} set={set} saving={save.pending} deleting={destroy.pending} onSave={onSave} onDelete={onDelete} />
        <BundleMembers members={form.members} academies={academies.data} onAdd={addMember} onChange={setMember}
          onLink={linkAcademy} onMove={moveMember} onRemove={removeMember} />
      </div>

      {saved && (
        <div className="space-y-8 border-t border-ink-200 pt-6">
          <PackageCodes key={`c${saved.id}`} bundle={saved} onChange={salesChanged} />
          <PackageSubscribers key={`s${saved.id}`} bundle={saved} onChange={salesChanged} />
        </div>
      )}
    </div>
  )
}
