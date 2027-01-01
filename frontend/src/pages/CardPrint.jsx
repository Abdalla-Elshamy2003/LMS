import { useEffect, useState } from 'react'
import { Link2, Link2Off, Printer } from 'lucide-react'
import api from '../lib/api'
import { fmtNum } from '../lib/format'
import { useAction, useResource } from '../hooks/useResource'
import { ConfirmDialog, DataTable, FilterBar, Ltr, Notice, Pagination, PendingButton, useDebounced } from '../features/_shared'
import BindDialog from '../features/cards/BindDialog'
import PrintCard from '../features/cards/PrintCard'
import { useCardSheet } from '../features/cards/useCardSheet'
import PageHero from '../components/shell/PageHero'

const PAGE_SIZE = 20

/** The RFID number of each student on the page. The list itself does not carry it. */
function useCardUids(rows) {
  const [uids, setUids] = useState({})
  const ids = (rows || []).map((s) => s.id).join(',')
  useEffect(() => {
    if (!ids) return undefined
    let live = true
    api.post('/gate/students/passes', { studentIds: ids.split(',').map(Number) })
      .then(({ data }) => live && setUids((all) => ({ ...all, ...Object.fromEntries(data.map((p) => [p.studentId, p.cardUid || null])) })))
      .catch(() => {}) // the column stays a dash; binding and printing do not depend on it
    return () => { live = false }
  }, [ids])
  return [uids, (id, uid) => setUids((all) => ({ ...all, [id]: uid }))]
}

/**
 * Issuing physical cards: prints student cards, and binds RFID/NFC cards to students.
 *
 * The printed card carries the same public /student/verify/<token> URL as the phone QR, so a card and
 * a phone are interchangeable: a phone camera opens the public verification page, and a keyboard-style
 * reader types the URL into the card scanner, which the server reduces back to the token. Cards printed
 * earlier with a bare token keep working. QR rather than a 1D barcode because the
 * `qrcode` library is already bundled; a 1D-only scanner would need a barcode library added, which
 * isn't worth a dependency unless the academy's reader can't do 2D.
 *
 * RFID is different and needs the bind step: the chip's UID is fixed in the factory, so the card
 * has to be introduced to the student rather than printed for them.
 */
export default function CardPrint() {
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(0)
  const [selected, setSelected] = useState(() => new Set())
  const [binding, setBinding] = useState(null)
  const [unbinding, setUnbinding] = useState(null)
  const [message, setMessage] = useState('')
  const q = useDebounced(query, 300)
  const students = useResource('/students', { params: { q, page, size: PAGE_SIZE } })
  const data = students.data
  const rows = data?.content
  const [uids, setUid] = useCardUids(rows)
  const sheet = useCardSheet()

  const change = (ids, on) => setSelected((old) => {
    const next = new Set(old)
    ids.forEach((id) => (on ? next.add(id) : next.delete(id)))
    return next
  })
  const pageIds = (rows || []).map((s) => s.id)
  const pageChosen = pageIds.length > 0 && pageIds.every((id) => selected.has(id))
  const pickAll = useAction(() => api.get('/students/ids', { params: { q } }), { onSuccess: (ids) => change(ids, true) })

  const bind = useAction((studentId, cardUid) => api.post(`/gate/students/${studentId}/card`, { cardUid }), {
    onSuccess: (_, studentId, cardUid) => { setUid(studentId, cardUid.trim()); setMessage('تم ربط الكارت بالطالب'); setBinding(null) },
  })
  const unbind = useAction((s) => api.delete(`/gate/students/${s.id}/card`), {
    onSuccess: (_, s) => { setUid(s.id, null); setMessage('تم فك ارتباط الكارت. تقدر تصدر كارت بديل'); setUnbinding(null) },
  })
  const open = (setter, s) => { setMessage(''); bind.clearError(); unbind.clearError(); setter(s) }
  const search = (text) => { setQuery(text); setPage(0) }

  const columns = [
    {
      key: 'selected', header: 'اختيار', primary: true, headerClassName: 'w-16',
      cell: (s) => (
        <label className="grid h-11 w-11 cursor-pointer place-items-center">
          <input type="checkbox" className="h-5 w-5 accent-brand-600" checked={selected.has(s.id)} onChange={(e) => change([s.id], e.target.checked)} aria-label={`اختيار ${s.fullName}`} />
        </label>
      ),
    },
    { key: 'fullName', header: 'الطالب', primary: true, cell: (s) => <span className="font-semibold text-ink-900">{s.fullName}</span> },
    { key: 'code', header: 'الكود', cell: (s) => <Ltr>{s.code}</Ltr> },
    { key: 'cardUid', header: 'كارت RFID', cell: (s) => (uids[s.id] ? <Ltr>{uids[s.id]}</Ltr> : '—') },
  ]

  return (
    <div className="space-y-5">
      <div className="space-y-5 print:hidden">
        <PageHero title="إصدار كارتات PVC"
          description="اختار الطلاب واطبع الكارتات على ورق ثم سلّمها لمطبعة PVC. لو بتستخدم كارتات RFID، اربط كل كارت بالطالب من هنا قبل ما تسلّمه." />
        <Notice tone="danger">{sheet.error || pickAll.error}</Notice>
        <Notice tone="success">{message}</Notice>

        <FilterBar search={{ value: query, onChange: search, label: 'ابحث عن طالب بالاسم أو الكود', placeholder: 'ابحث بالاسم أو الكود' }}
          active={Boolean(query)} onClear={() => search('')} count={data ? `${fmtNum(data.totalElements)} طالب` : null} />

        <div className="card flex flex-wrap items-center gap-2 p-3">
          <p className="me-auto px-1 text-sm font-semibold text-ink-900" role="status">
            {sheet.progress ? `بنجهّز ${fmtNum(sheet.progress.done)} من ${fmtNum(sheet.progress.total)} كارت…` : `اخترت ${fmtNum(selected.size)} طالب`}
          </p>
          {pageIds.length > 0 && <button type="button" className="btn-ghost" onClick={() => change(pageIds, !pageChosen)}>{pageChosen ? 'سيب الصفحة دي' : 'اختار الصفحة دي'}</button>}
          {data?.totalPages > 1 && <PendingButton type="button" className="btn-ghost" pending={pickAll.pending} onClick={() => pickAll.run()}>اختار الكل ({fmtNum(data.totalElements)})</PendingButton>}
          {selected.size > 0 && !sheet.progress && <button type="button" className="btn-ghost" onClick={() => setSelected(new Set())}>امسح الاختيار</button>}
          {sheet.progress && <button type="button" className="btn-ghost" onClick={sheet.cancel}>إلغاء</button>}
          <PendingButton type="button" icon={Printer} pending={Boolean(sheet.progress)} disabled={!selected.size} onClick={() => sheet.print([...selected])}>اطبع الكارتات</PendingButton>
        </div>

        <DataTable caption="الطلاب: اختيار للطباعة وربط كارتات RFID" columns={columns} rows={rows} pageSize={null} maxHeight={null}
          loading={students.loading} error={students.error} onRetry={students.reload} empty={{ title: 'مفيش طلاب مطابقين', hint: 'جرّب اسم أو كود تاني.' }} topic={query ? 'search' : 'students'} dense
          actionsLabel={(s) => `خيارات كارت ${s.fullName}`}
          rowActions={(s) => [
            { label: uids[s.id] ? 'غيّر الكارت' : 'اربط كارت', icon: Link2, onClick: () => open(setBinding, s) },
            { label: 'فك الكارت', icon: Link2Off, danger: true, hidden: !uids[s.id], onClick: () => open(setUnbinding, s) },
          ]} />
        {data?.totalPages > 1 && <Pagination page={page} totalPages={data.totalPages} onChange={setPage} summary={`${fmtNum(data.totalElements)} طالب`} />}
      </div>

      {binding && (
        <BindDialog student={binding} busy={bind.pending} error={bind.error} onCancel={() => setBinding(null)} onBind={bind.run} />
      )}
      {unbinding && (
        <ConfirmDialog title={`تفك كارت ${unbinding.fullName}؟`} confirmLabel="فك الكارت" pending={unbind.pending} error={unbind.error}
          onConfirm={() => unbind.run(unbinding)} onClose={() => setUnbinding(null)}>
          <p>الكارت هيبطل يشتغل على القارئ لحد ما تربط كارت جديد. كود الموبايل مش هيتأثر.</p>
        </ConfirmDialog>
      )}

      {sheet.cards && (
        <div className="card-sheet hidden print:grid print:grid-cols-2 print:gap-3">
          {sheet.cards.map((c) => <div key={c.studentId} className="break-inside-avoid"><PrintCard student={c} qr={c.qr} /></div>)}
        </div>
      )}
    </div>
  )
}
