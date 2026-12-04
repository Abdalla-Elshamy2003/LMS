import { useEffect, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Printer } from 'lucide-react'
import { useResource } from '../../hooks/useResource'
import { EmptyState, Resource, SkeletonList } from '../../components/ui'
import CenterCard from './CenterCard'
import { groupLabel, useCenterGroups, useCenterProfile } from './centerData'
import { num } from './centerUtils'
import PageHero from '../../components/shell/PageHero'

/**
 * Printing students' cards: a whole group at once, or the students picked on the students page. Ten CR80 cards fit on
 * an A4 sheet; only the cards reach the paper.
 */
export default function CenterCards() {
  const [params, setParams] = useSearchParams()
  const students = useResource('/center/students')
  const groups = useCenterGroups()
  const center = useCenterProfile()
  const ids = useMemo(() => new Set((params.get('ids') || '').split(',').filter(Boolean).map(Number)), [params])
  const groupId = params.get('group') || ''

  // print.css hides the app shell while this screen is open, so only the cards reach the paper.
  useEffect(() => {
    document.body.classList.add('printing-cards')
    return () => document.body.classList.remove('printing-cards')
  }, [])

  const pick = (value) => setParams(value ? { group: value } : {}, { replace: true })

  return (
    <div className="space-y-5">
      <div className="print:hidden">
        <PageHero title="اطبع الكارتات واديها للطلاب"
          description="كل كارت عليه اسم الطالب وكوده، المدرس والمادة، أيام الحصة وميعادها، والقاعة — والـ QR اللي بيتمسح عند الباب. ١٠ كارتات في ورقة A4 — قصّها أو ابعتها لمطبعة الكارتات." />
      </div>

      <Resource resource={students} skeleton={<div className="print:hidden"><SkeletonList rows={3} className="h-24" /></div>}>
        {(all) => {
          const active = all.filter((s) => s.active)
          const shown = active.filter((s) => (ids.size ? ids.has(s.id) : !groupId || String(s.groupId) === groupId))
          return (
            <>
              <div className="card flex flex-wrap items-center gap-3 p-3 print:hidden sm:p-4">
                {ids.size ? (
                  <p className="flex flex-1 flex-wrap items-center gap-2 text-sm font-semibold text-ink-800">
                    الطلاب المختارين ({num(shown.length)})
                    <button type="button" className="btn-ghost btn-sm" onClick={() => pick('')}>اعرض كل الطلاب</button>
                  </p>
                ) : (
                  <select className="input min-w-0 flex-1 basis-60" value={groupId} onChange={(e) => pick(e.target.value)} aria-label="المجموعة">
                    <option value="">كل الطلاب ({num(active.length)})</option>
                    {(groups.data || []).map((g) => <option key={g.id} value={g.id}>{groupLabel(g)} ({num(g.students)})</option>)}
                  </select>
                )}
                <button type="button" className="btn-primary w-full sm:w-auto" disabled={!shown.length} onClick={() => window.print()}>
                  <Printer size={17} aria-hidden="true" /> اطبع {num(shown.length)} كارت
                </button>
              </div>

              {shown.length === 0 ? (
                <div className="card print:hidden"><EmptyState topic="students" title="مفيش كارتات للطباعة" hint="اختار مجموعة فيها طلاب" /></div>
              ) : (
                <div className="grid justify-center gap-4 overflow-x-auto sm:grid-cols-[repeat(auto-fill,85.6mm)] print:grid-cols-[85.6mm_85.6mm] print:gap-[4mm] print:overflow-visible">
                  {shown.map((s) => <CenterCard key={s.id} student={s} centerName={center.data?.name || ''} />)}
                </div>
              )}
            </>
          )
        }}
      </Resource>
    </div>
  )
}
