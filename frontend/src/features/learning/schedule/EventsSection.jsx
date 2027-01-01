import { useState } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import api from '../../../lib/api'
import { useAction, useResource } from '../../../hooks/useResource'
import ActionMenu from '../../../components/ActionMenu'
import { EmptyState, Resource, Section, SkeletonList, Tag } from '../../../components/ui'
import { ConfirmDialog, Notice, Paged } from '../../_shared'
import { fmtDate, fmtDayTime } from '../../../lib/format'
import { cairoDate } from '../../../lib/cairo'
import EventFormModal from './EventFormModal'
import { EVENT_TYPES } from './calendarEvents'

/** One-off dates of the next two months: exams days, holidays, meetings. Staff add them; each event says who may change it. */
export default function EventsSection({ manage }) {
  const events = useResource('/calendar')
  const [form, setForm] = useState(null)
  const [removing, setRemoving] = useState(null)
  const [message, setMessage] = useState('')
  const done = (text) => { setForm(null); setRemoving(null); setMessage(text); events.reload() }
  const remove = useAction((e) => api.delete(`/calendar/${e.id}`), { onSuccess: () => done('المناسبة اتمسحت') })
  // Most learners' academies never use the calendar: nothing to show them means no section at all.
  if (!manage && !events.error && !events.data?.length) return null

  return (
    <Section title="مناسبات ومواعيد مهمة" description="أيام الامتحانات والإجازات والاجتماعات في الشهرين الجايين."
      action={manage && <button type="button" onClick={() => { setMessage(''); setForm({}) }} className="btn-soft"><Plus size={16} aria-hidden="true" />مناسبة جديدة</button>}>
      <Notice tone="success" className="mb-3">{message}</Notice>
      <Resource resource={events} skeleton={<SkeletonList rows={2} className="h-14" />}>
        {(list) => (!list.length
          ? <EmptyState compact topic="generic" title="مفيش مناسبات قريبة" hint="ضيف أول مناسبة وهتظهر لكل الطلاب وأولياء الأمور." />
          : (
            <Paged items={list} size={6} noun="مناسبة">
              {(rows) => (
                <ul className="divide-y divide-ink-100">
                  {rows.map((e) => {
                    const type = EVENT_TYPES[e.type] || EVENT_TYPES.EVENT
                    return (
                      <li key={e.id} className="flex items-start gap-3 py-3">
                        <div className="min-w-0 flex-1">
                          <p className="flex flex-wrap items-center gap-2"><b className="text-sm text-ink-900">{e.title}</b><Tag tone={type.tone}>{type.label}</Tag></p>
                          <p className="mt-1 text-xs text-ink-600">
                            {fmtDayTime(e.startAt)}{e.endAt && cairoDate(e.endAt) !== cairoDate(e.startAt) && ` لحد ${fmtDate(e.endAt)}`}
                          </p>
                        </div>
                        {e.editable && (
                          <ActionMenu label={`خيارات ${e.title}`} items={[
                            { label: 'تعديل', icon: Pencil, onClick: () => { setMessage(''); setForm(e) } },
                            { label: 'مسح', icon: Trash2, danger: true, onClick: () => { setMessage(''); remove.clearError(); setRemoving(e) } },
                          ]} />
                        )}
                      </li>
                    )
                  })}
                </ul>
              )}
            </Paged>
          ))}
      </Resource>
      {form && <EventFormModal event={form.id ? form : null} onClose={() => setForm(null)} onSaved={() => done(form.id ? 'التعديل اتحفظ' : 'المناسبة اتضافت')} />}
      {removing && (
        <ConfirmDialog title={`تمسح «${removing.title}»؟`} confirmLabel="امسح" pending={remove.pending} error={remove.error}
          onConfirm={() => remove.run(removing)} onClose={() => setRemoving(null)}>
          <p>هتختفي من جدول الطلاب وأولياء الأمور.</p>
        </ConfirmDialog>
      )}
    </Section>
  )
}
