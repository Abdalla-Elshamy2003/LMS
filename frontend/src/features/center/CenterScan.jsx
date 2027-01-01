import { Keyboard, ScanLine } from 'lucide-react'
import PageHero from '../../components/shell/PageHero'
import { Section, Spinner } from '../../components/ui'
import { Notice, useConfirm } from '../_shared'
import { TogglePill } from './centerUi'
import QrCamera from './QrCamera'
import ScanLog from './ScanLog'
import ScanResult from './ScanResult'
import { useDeskScan } from './useDeskScan'

/**
 * The door desk. A card's QR from the camera or a USB barcode reader — or the code typed by hand — marks the student
 * present at today's session of their group; the fee is recorded as collected when the center collects at the door.
 * The last result stays big on screen with undo and "collected / not yet".
 */
export default function CenterScan() {
  const desk = useDeskScan()
  const { camera, busy } = desk
  const [ask, dialog] = useConfirm()
  const undo = () => ask({ title: `تلغي حضور ${desk.result.student.name}؟`, label: 'الغي الحضور', onConfirm: desk.undo })

  return (
    <div>
      <PageHero />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <Section title="امسح الكارت">
          <div role="group" aria-label="طريقة المسح" className="mb-4 flex flex-wrap gap-2">
            <TogglePill pressed={camera} onClick={() => desk.setCamera(true)} icon={ScanLine}>الكاميرا</TogglePill>
            <TogglePill pressed={!camera} onClick={() => desk.setCamera(false)} icon={Keyboard}>قارئ باركود / كتابة</TogglePill>
          </div>
          {camera && <QrCamera onResult={desk.send} paused={busy} />}
          <form onSubmit={desk.submit} className={camera ? 'mt-5' : ''}>
            <label className="label" htmlFor="center-scan-input">{camera ? 'أو اكتب كود الطالب' : 'امسح الكارت بالقارئ أو اكتب الكود'}</label>
            <div className="flex gap-2">
              <input id="center-scan-input" ref={desk.inputRef} autoComplete="off" dir="ltr" inputMode="text" aria-describedby="center-scan-hint"
                placeholder="1001" className="input min-h-[52px] text-center font-mono text-xl tracking-widest" />
              <button type="submit" aria-busy={busy || undefined} className="btn-primary btn-lg shrink-0">
                {busy ? <Spinner className="h-5 w-5 border-white/40 border-t-white" /> : 'تسجيل'}
              </button>
            </div>
            <p id="center-scan-hint" className="field-hint leading-6">قارئ الباركود بيكتب الكود ويدوس Enter لوحده. أول مسح في اليوم بيسجل الحضور، والمسح التاني ما بيكررش.</p>
          </form>
        </Section>

        <div className="space-y-5" aria-busy={busy}>
          <h2 className="sr-only">نتيجة آخر مسح</h2>
          <Notice tone="danger">{desk.actionError}</Notice>
          <ScanResult result={desk.result} error={desk.error} onPaid={desk.setPaid} onUndo={undo} />
          <ScanLog log={desk.log} />
        </div>
      </div>
      {dialog}
    </div>
  )
}
