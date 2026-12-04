import { useState } from 'react'
import { Link2, Link2Off, Printer } from 'lucide-react'
import api from '../lib/api'
import { qrDataUrl } from '../lib/qr'
import { fmtNum } from '../lib/format'
import { useAction, useResource } from '../hooks/useResource'
import { studentVerifyUrl } from '../features/student-verification/studentVerificationApi'

import { DataTable, FilterBar, Ltr, Notice } from '../features/_shared'
import BindDialog from '../features/cards/BindDialog'
import PrintCard from '../features/cards/PrintCard'
import PageHero from '../components/shell/PageHero'

const studentList = (data) => data?.content || data || []
const EMPTY = { title: 'مفيش طلاب مطابقين', hint: 'جرّب اسم أو كود تاني.' }

/**
 * Issuing physical cards: prints a sheet of student cards, and binds RFID/NFC cards to students.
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
 *
 * Everything except the sheet of cards is `print:hidden`; the sheet and `PrintCard` are the print layout.
 */
export default function CardPrint() {
  const students = useResource('/students?size=500', { select: studentList })
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(() => new Set())
  const [qrs, setQrs] = useState({})
  const [binding, setBinding] = useState(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const toggle = async (s) => {
    const next = new Set(selected)
    if (next.has(s.id)) next.delete(s.id)
    else {
      next.add(s.id)
      if (!qrs[s.id]) {
        try {
          const { data: pass } = await api.get(`/gate/students/${s.id}/pass`)
          const url = await qrDataUrl(studentVerifyUrl(pass.token), { width: 320 })
          setQrs((q) => ({ ...q, [s.id]: { url, pass } }))
        } catch {
          setError(`تعذّر تجهيز كارت ${s.fullName}`)
          return
        }
      }
    }
    setSelected(next)
  }

  const bind = useAction((studentId, cardUid) => api.post(`/gate/students/${studentId}/card`, { cardUid }), {
    onSuccess: () => { setMessage('تم ربط الكارت بالطالب'); setBinding(null) },
  })
  const unbind = useAction((studentId) => api.delete(`/gate/students/${studentId}/card`), {
    onSuccess: () => setMessage('تم فك ارتباط الكارت. تقدر تصدر كارت بديل'),
  })
  const clearMessages = () => { setError(''); setMessage(''); bind.clearError(); unbind.clearError() }
  const startBinding = (s) => { clearMessages(); setBinding(s) }

  const all = students.data || []
  const filtered = all.filter((s) =>
    !query || s.fullName?.includes(query) || s.code?.toLowerCase().includes(query.toLowerCase()))
  const chosen = all.filter((s) => selected.has(s.id))

  const columns = [
    {
      key: 'selected', header: 'اختيار', headerClassName: 'w-16',
      cell: (s) => (
        <label className="grid h-11 w-11 cursor-pointer place-items-center">
          <input type="checkbox" className="h-5 w-5 accent-brand-600" checked={selected.has(s.id)} onChange={() => toggle(s)} aria-label={`اختيار ${s.fullName}`} />
        </label>
      ),
    },
    { key: 'fullName', header: 'الطالب', primary: true, sortable: true, cell: (s) => <span className="font-semibold text-ink-900">{s.fullName}</span> },
    { key: 'code', header: 'الكود', sortable: true, cell: (s) => <Ltr>{s.code}</Ltr> },
    { key: 'cardUid', header: 'كارت RFID', cell: (s) => (qrs[s.id]?.pass?.cardUid ? <Ltr>{qrs[s.id].pass.cardUid}</Ltr> : '—') },
  ]

  return (
    <div className="space-y-5">
      <div className="print:hidden">
        <PageHero title="إصدار كارتات PVC"
          description="اختار الطلاب واطبع الكارتات على ورق ثم سلّمها لمطبعة PVC. لو بتستخدم كارتات RFID، اربط كل كارت بالطالب من هنا قبل ما تسلّمه." />
      </div>

      <Notice tone="danger" className="print:hidden">{error || unbind.error}</Notice>
      <Notice tone="success" className="print:hidden">{message}</Notice>

      <div className="space-y-3 print:hidden">
        <FilterBar
          search={{ value: query, onChange: setQuery, label: 'ابحث عن طالب بالاسم أو الكود', placeholder: 'ابحث بالاسم أو الكود' }}
          active={Boolean(query)} onClear={() => setQuery('')}
          count={`تم اختيار ${fmtNum(chosen.length)} طالب`}
          actions={chosen.length > 0 && (
            <button type="button" onClick={() => window.print()} className="btn-primary"><Printer size={16} aria-hidden="true" />اطبع الكارتات</button>
          )} />
        <DataTable caption="الطلاب: اختيار للطباعة وربط كارتات RFID" columns={columns} rows={filtered}
          loading={students.loading} error={students.error} onRetry={students.reload} empty={EMPTY} topic={query ? 'search' : 'students'} maxHeight="max-h-[420px]" dense
          actionsLabel={(s) => `خيارات كارت ${s.fullName}`}
          rowActions={(s) => [
            { label: 'اربط كارت', icon: Link2, onClick: () => startBinding(s) },
            { label: 'فك الكارت', icon: Link2Off, danger: true, disabled: unbind.pending, onClick: () => { clearMessages(); unbind.run(s.id) } },
          ]} />
      </div>

      {binding && (
        <BindDialog student={binding} busy={bind.pending} error={bind.error} onCancel={() => setBinding(null)}
          onBind={(studentId, cardUid) => { clearMessages(); bind.run(studentId, cardUid) }} />
      )}

      {chosen.length > 0 && (
        <div className="grid grid-cols-2 gap-4 print:grid-cols-2 print:gap-3">
          {chosen.map((s) => <PrintCard key={s.id} student={s} qr={qrs[s.id]?.url} />)}
        </div>
      )}
    </div>
  )
}
