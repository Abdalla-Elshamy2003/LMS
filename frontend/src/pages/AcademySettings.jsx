import { useState } from 'react'
import { useAuth } from '../lib/auth'
import { EmptyState, ErrorState, PageLoader } from '../components/ui'
import { Notice, TabPanel, Tabs, useConfirm } from '../features/_shared'
import AssistantAccounts from '../features/assistant/AssistantAccounts'
import { academyAccess, tabsFor } from '../features/academy/academy.config'
import { useAcademyWorkspace } from '../features/academy/useAcademyWorkspace'
import AcademyToolbar from '../features/academy/AcademyToolbar'
import NewAcademyForm from '../features/academy/NewAcademyForm'
import AdminWorkspaceBar from '../features/academy/AdminWorkspaceBar'
import ContentTab from '../features/academy/ContentTab'
import VideosTab from '../features/academy/VideosTab'
import StudentsTab from '../features/academy/StudentsTab'
import PaymentsTab from '../features/academy/PaymentsTab'
import CredentialsTab from '../features/academy/CredentialsTab'
import PageHero from '../components/shell/PageHero'

/** The teacher's public page and everything attached to it: content, videos, student accounts, payments, logins. */
export default function AcademySettings() {
  const { user } = useAuth()
  const access = academyAccess(user.role)
  const { admin, assistant, allowed } = access
  const ws = useAcademyWorkspace(access)
  const [tab, setTab] = useState('content')
  const [creating, setCreating] = useState(false)
  const [ask, dialog] = useConfirm()

  const hero = <PageHero title="صفحة المدرس وحسابات الطلاب"
    description="عدّل النصوص والصور، وأنشئ حسابات الطلاب وحدد الكورسات المسموحة لكل طالب." />
  const alone = (body) => <div className="mx-auto max-w-6xl">{hero}{body}</div>

  if (!allowed) return alone(<div className="card p-8 text-ink-700">هذه الصفحة متاحة للمدرس والإدارة فقط.</div>)
  if (!ws.items) return ws.loadError ? alone(<div className="card"><ErrorState message={ws.loadError} onRetry={ws.reload} /></div>) : <PageLoader />
  if (!ws.items.length && !admin) {
    return alone(
      <div className="card">
        <EmptyState topic="courses" title="لسه مفيش صفحة باسمك"
          hint="صفحة المستر مساحة مستقلة بلينك خاص بيك وحسابات طلاب تخصّك وحدك. اطلب من الإدارة إنشاءها وربطها بحسابك، وهتلاقيها هنا على طول." />
      </div>,
    )
  }

  const { form, busy } = ws
  const select = (id) => {
    const go = () => { ws.setSelected(id); setCreating(false) }
    if (!ws.dirty) go()
    else ask({ title: 'تسيب التعديلات؟', text: `فيه تعديلات في صفحة ${form.name} لسه ما اتحفظتش.`, label: 'سيبها وافتح التانية', onConfirm: go })
  }
  const tabs = tabsFor(access)
  const current = tabs.some((t) => t.key === tab) ? tab : 'content'

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      {hero}
      {dialog}

      <AcademyToolbar items={ws.items} selected={ws.selected} form={form} teachers={ws.teachers} admin={admin} busy={busy}
        creating={creating} onToggleCreate={() => setCreating((open) => !open)} onSetOwner={ws.setOwner}
        onSelect={select} />

      <Notice tone="danger">{ws.error || ws.listError}</Notice>
      <Notice tone="success">{ws.message}</Notice>

      {creating && <NewAcademyForm busy={busy} onCancel={() => setCreating(false)} onCreate={(body, after) => ws.createAcademy(body, () => { after(); setCreating(false) })} />}

      {ws.dirty && <Notice tone="warning">فيه تعديلات لسه ما اتحفظتش. اضغط حفظ في نفس القسم عشان تظهر للطلاب.</Notice>}

      {form && (
        <>
          {admin && <AdminWorkspaceBar form={form} busy={busy} onEnter={ws.enterWorkspace} onSetHome={ws.setHome} />}
          <Tabs label="أقسام صفحة المدرس" tabs={tabs} value={current} onChange={setTab} />
          {/* Keyed by the selected space, so half-typed forms never carry over from one teacher to another. */}
          <TabPanel tab={current} key={`${ws.selected}-${current}`}>
            {current === 'content' && (
              <ContentTab form={form} setForm={ws.setForm} busy={busy} assistant={assistant} onSave={ws.savePage}
                onUpload={ws.uploadImage} onAddPoster={ws.addPoster} onSaveGallery={ws.saveGallery} />
            )}
            {current === 'videos' && <VideosTab videos={form.videos || []} busy={busy} onSaveVideos={ws.saveVideos} />}
            {current === 'students' && <StudentsTab students={ws.students} courses={ws.courses} busy={busy} onSave={ws.saveStudent} onRemove={ws.removeStudent} />}
            {current === 'payments' && <PaymentsTab form={form} setForm={ws.setForm} courses={ws.courses} busy={busy} assistant={assistant} onSave={ws.savePayments} />}
            {current === 'assistants' && <AssistantAccounts academyId={ws.selected} />}
            {current === 'credentials' && <CredentialsTab busy={busy} onSave={ws.saveCredentials} />}
          </TabPanel>
        </>
      )}
    </div>
  )
}
