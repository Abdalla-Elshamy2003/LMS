import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { useResource } from '../hooks/useResource'
import { useLeaveGuard } from '../hooks/useLeaveGuard'
import { EmptyState, ErrorState, Skeleton } from '../components/ui'
import PageHero from '../components/shell/PageHero'
import { Notice, useConfirm } from '../features/_shared'
import BundleList from '../features/bundles/BundleList'
import BundleWorkspace from '../features/bundles/BundleWorkspace'
import { blankBundle, bundleChanged, toDraft } from '../features/bundles/bundleRules'
import { SECTIONS } from '../features/bundles/bundles.config'

const NEW = 'new'

/**
 * Head office: teacher packages (باقات المدرسين). A list of every package, then one package at a time with its details,
 * teachers, codes and subscribers side by side as sections. Which one is open lives in the address (`?bundle=&section=`),
 * so back, refresh and a shared link all work; unsaved edits are kept per package until they are saved or dropped.
 */
export default function Bundles({ embedded = false }) {
  const bundles = useResource('/bundles')
  const academies = useResource('/academies', { initial: [] })
  const [params, setParams] = useSearchParams()
  const [drafts, setDrafts] = useState({})
  const [done, setDone] = useState('')
  const [ask, dialog] = useConfirm()

  const openId = params.get('bundle')
  const section = SECTIONS[params.get('section')] || SECTIONS.details
  const saved = openId && openId !== NEW ? bundles.data?.find((b) => String(b.id) === openId) : null
  const base = saved || blankBundle()
  const changed = (key) => {
    const from = key === NEW ? blankBundle() : bundles.data?.find((b) => String(b.id) === key)
    return Boolean(from && drafts[key] && bundleChanged(drafts[key], from))
  }
  const unsaved = Object.keys(drafts).filter(changed)

  useLeaveGuard(unsaved.length > 0,
    (go) => ask({ title: 'تسيب التعديلات؟', text: 'فيه تعديلات في الباقات لسه ما اتحفظتش، وهتضيع لو خرجت من الصفحة.', label: 'اخرج من غير حفظ', onConfirm: go }),
    (url) => url.pathname === window.location.pathname && url.searchParams.get('tab') === params.get('tab'))

  /** The address of a package's section, or of the list, keeping whatever else the address holds. */
  const search = (id, at) => {
    const next = new URLSearchParams(params)
    next.delete('bundle'); next.delete('section')
    if (id) next.set('bundle', id)
    if (id && at && at !== SECTIONS.details) next.set('section', at)
    return next
  }
  const show = (id, at, options) => { setDone(''); setParams(search(id, at), options) }
  const drop = (key) => setDrafts(({ [key]: _gone, ...rest }) => rest)
  const edit = (change) => { setDone(''); setDrafts((d) => ({ ...d, [openId]: change(d[openId] || toDraft(base)) })) }

  const onSaved = (bundle) => {
    bundles.setData((list) => (list.some((b) => b.id === bundle.id) ? list.map((b) => (b.id === bundle.id ? bundle : b)) : [...list, bundle]))
    drop(openId)
    if (openId === NEW) setParams(search(bundle.id), { replace: true })
    setDone(openId === NEW ? `اتعملت «${bundle.name}». كمّل الخطوات اللي تحت عشان تبدأ تبيعها.` : 'اتحفظت التعديلات')
    bundles.reload()
  }
  const onDeleted = (bundle) => {
    drop(String(bundle.id))
    setParams(search(null), { replace: true })
    bundles.setData((list) => list.filter((b) => b.id !== bundle.id))
    setDone(`اتحذفت «${bundle.name}»`)
  }

  const newButton = (
    <button type="button" className={embedded ? 'btn-soft' : 'btn-primary'} onClick={() => show(NEW)}>
      <Plus size={17} aria-hidden="true" />باقة جديدة
    </button>
  )

  if (!bundles.data) {
    return bundles.error && !bundles.loading
      ? <div className="card"><ErrorState message={bundles.error} onRetry={bundles.reload} /></div>
      : <div className="space-y-4" role="status" aria-label="جارٍ تحميل الباقات"><Skeleton className="h-40 w-full rounded-3xl" /><Skeleton className="h-72 w-full" /></div>
  }

  const listUrl = `?${search(null)}`
  const body = !openId ? (
    <>
      {!embedded && <PageHero title="باقات المدرسين" actions={newButton} description="كل باقة بتجمع مدرسين في سعر واحد. من هنا تجهّزها، وتطلع أكوادها، وتتابع المشتركين فيها." />}
      {embedded && <div className="flex justify-end">{newButton}</div>}
      <Notice tone="success">{done}</Notice>
      <BundleList bundles={bundles.data} unsaved={unsaved} hrefOf={(b, at) => `?${search(b.id, at)}`} onOpen={(b, at) => show(b.id, at)} onNew={() => show(NEW)} />
      {unsaved.includes(NEW) && (
        <Notice tone="warning">عندك باقة جديدة لسه ما اتحفظتش. <button type="button" className="underline" onClick={() => show(NEW)}>كمّلها</button></Notice>
      )}
    </>
  ) : openId !== NEW && !saved ? (
    <div className="card">
      <EmptyState topic="search" title="الباقة دي مش موجودة" hint="ممكن تكون اتحذفت." action={<button type="button" className="btn-primary" onClick={() => show(null)}>ارجع لكل الباقات</button>} />
    </div>
  ) : (
    <BundleWorkspace key={openId} embedded={embedded} bundle={saved} form={drafts[openId] || toDraft(base)} dirty={changed(openId)} done={done}
      section={section} onSection={(at) => show(openId, at, { replace: true })} listUrl={listUrl} academies={academies}
      onEdit={edit} onDiscard={() => { drop(openId); if (openId === NEW) show(null) }} onSaved={onSaved} onDeleted={onDeleted} onSalesChanged={bundles.reload} />
  )

  return <div className="space-y-6">{dialog}{body}</div>
}
