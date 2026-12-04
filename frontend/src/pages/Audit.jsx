import { useState } from 'react'
import { useResource } from '../hooks/useResource'

import { fmtNum } from '../lib/format'
import { DataTable, Pagination } from '../features/_shared'
import { AUDIT_COLUMNS } from '../features/ops/auditColumns'
import PageHero from '../components/shell/PageHero'

const PAGE_SIZE = 20

export default function Audit() {
  const [page, setPage] = useState(0)
  const audit = useResource('/dashboard/audit', { params: { page, size: PAGE_SIZE } })
  const data = audit.data

  return (
    <div className="space-y-4">
      <PageHero title="سجل التدقيق" description="تتبّع كامل لكل تغيير حسّاس في النظام" />
      <DataTable caption="سجل التدقيق" columns={AUDIT_COLUMNS} rows={data?.content} loading={audit.loading}
        error={audit.error} onRetry={audit.reload} skeletonRows={10} dense topic="generic"
        empty={{ title: 'السجل فارغ', hint: 'كل إنشاء أو تعديل حسّاس يُسجَّل هنا باسم من قام به ووقته.' }} />
      {data && data.totalPages > 0 && (
        <Pagination page={page} totalPages={data.totalPages} onChange={setPage}
          summary={data.totalElements != null ? `إجمالي ${fmtNum(data.totalElements)} سجل` : ''} />
      )}
    </div>
  )
}
