import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Copy, ExternalLink, Save, Trash2 } from 'lucide-react'
import api from '../../lib/api'
import { fmtMoney, fmtNum } from '../../lib/format'
import { useAction } from '../../hooks/useResource'
import { Card, EmptyState } from '../../components/ui'
import { ConfirmDialog, Notice, PendingButton, TabPanel, Tabs } from '../_shared'
import { useCopy } from '../reports/invoice/useCopy'
import BundleForm from './BundleForm'
import BundleMembers from './BundleMembers'
import BundleTodo from './BundleTodo'
import PackageCodes from './PackageCodes'
import PackageSubscribers from './PackageSubscribers'
import { bundleBody, bundleProblems } from './bundleRules'
import { SECTIONS, SECTION_ICON } from './bundles.config'

const PANEL = 'bundle-panel'

/** The four sections as tiles, each with the figure that matters in it. Codes and subscribers wait for the first save. */
function sectionTabs(form, bundle) {
  const closed = form.members.filter((m) => !m.academyId).length
  return [
    { key: SECTIONS.details, label: 'البيانات والسعر', figure: Number(form.price) > 0 ? fmtMoney(form.price) : 'من غير سعر', note: form.published ? 'ظاهرة للزوار' : 'مخفية عن الزوار', alert: !form.published },
    { key: SECTIONS.teachers, label: 'المدرسين', figure: fmtNum(form.members.length), note: closed ? `${fmtNum(closed)} من غير صفحة` : form.members.length ? 'كلهم مربوطين بصفحاتهم' : 'لسه محدش', alert: closed > 0 },
    { key: SECTIONS.codes, label: 'الأكواد', figure: bundle ? fmtNum(bundle.unusedCodes) : '—', note: bundle ? 'كود متاح تبعته' : 'بعد حفظ الباقة' },
    { key: SECTIONS.subscribers, label: 'المشتركين', figure: bundle ? fmtNum(bundle.subscribers) : '—', note: bundle ? 'طالب مشترك دلوقتي' : 'بعد حفظ الباقة' },
  ].map((t) => ({ ...t, icon: SECTION_ICON[t.key] }))
}

const AFTER_SAVE = {
  codes: { topic: 'payments', title: 'الأكواد بتتعمل بعد حفظ الباقة', hint: 'كل كود بيفتح الباقة كلها لطالب واحد. احفظ الباقة الأول، وبعدها اطلع منها لحد ١٠٠ كود في المرة.' },
  subscribers: { topic: 'students', title: 'المشتركين بيظهروا بعد حفظ الباقة', hint: 'هتشوف هنا كل طالب فعّل الباقة، وتقدر تفعّلها لطالب بنفسك.' },
}

/**
 * One package. Details and teachers are edited together and saved by the bar at the bottom, whichever section is open;
 * codes and subscribers work on the saved package straight away.
 */
export default function BundleWorkspace({ embedded, bundle, form, dirty, done, section, listUrl, academies, onSection, onEdit, onDiscard, onSaved, onDeleted, onSalesChanged }) {
  const [tried, setTried] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [copied, copy] = useCopy()
  const focus = useRef(null)
  const problems = bundleProblems(form)
  const shown = tried ? problems : { fields: {}, members: {} }
  const isNew = !bundle

  const save = useAction(() => (isNew ? api.post('/bundles', bundleBody(form)) : api.put(`/bundles/${bundle.id}`, bundleBody(form))), {
    onSuccess: (saved) => { setTried(false); onSaved(saved) },
  })
  const destroy = useAction(() => api.delete(`/bundles/${bundle.id}`, { params: { confirm: true } }), { onSuccess: () => onDeleted(bundle) })

  // A step or a failed save sends the reader to the field itself, which may be in a section that is only now opening.
  const [jump, setJump] = useState(0)
  useEffect(() => {
    if (!focus.current) return
    const target = document.querySelector(`#${PANEL} ${focus.current}`)
    focus.current = null
    target?.focus()
    target?.scrollIntoView({ block: 'center' })
  }, [jump])
  const go = (to, selector) => { if (to !== section) onSection(to); focus.current = selector; setJump((n) => n + 1) }

  const submit = () => {
    save.clearError(); setTried(true)
    if (problems.section) go(problems.section, '[aria-invalid="true"], [data-field="add-teacher"]')
    else save.run()
  }
  const discard = () => { setTried(false); save.clearError(); onDiscard() }

  const title = form.name.trim() || (isNew ? 'باقة جديدة' : bundle.name)
  const Heading = embedded ? 'h2' : 'h1'
  const back = <Link to={listUrl} className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-brand-700 hover:underline"><ArrowRight size={16} aria-hidden="true" />كل الباقات</Link>
  const pageUrl = bundle && `${window.location.origin}/packages/${bundle.slug}`
  const actions = bundle?.published && (
    <>
      <a className="btn-soft" href={`/packages/${bundle.slug}`} target="_blank" rel="noreferrer"><ExternalLink size={16} aria-hidden="true" />شوف صفحة الباقة<span className="sr-only"> (تفتح في تبويب جديد)</span></a>
      <button type="button" className="btn-ghost" onClick={() => copy(pageUrl, 'page')}><Copy size={16} aria-hidden="true" /><span role="status">{copied === 'page' ? 'اتنسخ الرابط' : 'انسخ الرابط'}</span></button>
    </>
  )
  const waiting = isNew && AFTER_SAVE[section]

  return (
    <div className="space-y-5">
      {/* No page banner here on purpose: the sections and their tables should start at the top of the screen. */}
      <header>
        {back}
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <div className="min-w-0">
            <Heading className="break-words font-display text-2xl font-extrabold leading-tight text-ink-900 sm:text-3xl">{title}</Heading>
            <p className="mt-1 text-sm text-ink-600">{isNew ? 'اكتب البيانات، ضيف المدرسين، واحفظ. بعدها تطلع الأكواد وتتابع المشتركين.' : <bdi dir="ltr">/packages/{bundle.slug}</bdi>}</p>
          </div>
          {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        </div>
      </header>

      <Tabs variant="tiles" label="أقسام الباقة" tabs={sectionTabs(form, bundle)} value={section} onChange={onSection} />
      <Notice tone="success">{!dirty && done}</Notice>
      {bundle && !dirty && <BundleTodo bundle={bundle} onGo={(to, field) => go(to, field ? `[data-field="${field}"]` : 'input, select, button')} />}
      <Notice tone="warning">{section === SECTIONS.teachers && academies.error && 'تعذّر تحميل صفحات المدرسين، فمش هتقدر تربط مدرس بصفحته دلوقتي.'}</Notice>

      <div id={PANEL}>
        <TabPanel tab={section} className="outline-none">
          {section === SECTIONS.details && <BundleForm form={form} saved={bundle} errors={shown.fields} onEdit={onEdit} onSubmit={submit} />}
          {section === SECTIONS.teachers && <BundleMembers members={form.members} academies={academies.data || []} errors={shown} onEdit={onEdit} />}
          {waiting && <Card><EmptyState {...waiting} action={<button type="button" className="btn-soft" onClick={() => onSection(SECTIONS.details)}>كمّل بيانات الباقة</button>} /></Card>}
          {bundle && section === SECTIONS.codes && <PackageCodes bundle={bundle} onChange={onSalesChanged} onGo={go} />}
          {bundle && section === SECTIONS.subscribers && <PackageSubscribers bundle={bundle} onChange={onSalesChanged} onGo={go} />}
        </TabPanel>
      </div>

      {bundle && section === SECTIONS.details && !dirty && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ink-200 pt-4">
          <p className="text-sm text-ink-600">الحذف بيلغي أكواد الباقة واشتراكات طلابها.</p>
          <button type="button" className="btn-ghost text-rose-700" onClick={() => { destroy.clearError(); setDeleting(true) }}><Trash2 size={16} aria-hidden="true" />احذف الباقة</button>
        </div>
      )}

      {(isNew || dirty) && (
        <div className="sticky bottom-3 z-10 space-y-3 rounded-2xl border border-ink-300 bg-white p-3 shadow-float sm:p-4">
          <Notice tone="danger">{save.error || (tried && problems.section && 'فيه بيانات ناقصة أو غلط. صحّح الخانات اللي عليها ملاحظة واحفظ تاني.')}</Notice>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-semibold text-ink-800" role="status">{isNew ? 'الباقة لسه ما اتحفظتش' : 'فيه تعديلات لسه ما اتحفظتش'}</p>
            <div className="flex flex-wrap gap-2">
              <PendingButton type="button" pending={save.pending} icon={Save} onClick={submit}>{isNew ? 'احفظ الباقة' : 'احفظ التعديلات'}</PendingButton>
              <button type="button" className="btn-ghost" disabled={save.pending} onClick={discard}>{isNew ? 'إلغاء' : 'الغي التعديلات'}</button>
            </div>
          </div>
        </div>
      )}

      {deleting && (
        <ConfirmDialog title={`تحذف «${bundle.name}»؟`} confirmLabel="احذف الباقة" pending={destroy.pending} error={destroy.error} onConfirm={() => destroy.run()} onClose={() => setDeleting(false)}>
          <p>الباقة هتختفي من الموقع ومش هترجع.</p>
          {(bundle.subscribers > 0 || bundle.unusedCodes > 0) && (
            <p className="font-semibold text-ink-900">هيتلغى اشتراك {fmtNum(bundle.subscribers)} طالب، و{fmtNum(bundle.unusedCodes)} كود لسه ما اتستخدمش.</p>
          )}
          <p>الكورسات اللي الطالب مشترك فيها بطريقة تانية هتفضل مفتوحة له.</p>
        </ConfirmDialog>
      )}
    </div>
  )
}
