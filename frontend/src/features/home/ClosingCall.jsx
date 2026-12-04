import { Link } from 'react-router-dom'
import { Underlined } from '../../components/board/MarkerStroke'

/** The last word on the board: the same two ways in as the hero. */
export default function ClosingCall() {
  return (
    <section className="ink-field-navy mt-24 sm:mt-32">
      <div className="mx-auto flex max-w-[82rem] flex-wrap items-end justify-between gap-x-16 gap-y-10 px-5 py-20 sm:px-8 sm:py-24 xl:px-10">
        <div className="max-w-2xl">
          <h2 className="font-display text-5xl font-extrabold leading-[1.3] sm:text-7xl sm:leading-[1.3]">
            <Underlined ink="sun">جاهز تبدأ؟</Underlined>
          </h2>
          <p className="mt-6 text-lg leading-9 text-brand-100 sm:text-xl sm:leading-9">لو طالب.. اختار مسترك من فوق. ولو مستر.. مساحتك الخاصة بتتجهّز في دقايق.</p>
        </div>
        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
          <a href="#teachers" className="btn btn-lg bg-white font-display text-lg font-extrabold text-brand-800 hover:bg-brand-50">اختار مسترك</a>
          <Link to="/contact" className="btn btn-lg border-2 border-white font-display text-lg font-extrabold text-white hover:bg-white hover:text-ink-900">اطلب مساحة كمستر</Link>
        </div>
      </div>
    </section>
  )
}
