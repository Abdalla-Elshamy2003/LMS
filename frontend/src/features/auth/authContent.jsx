import { Award, BookOpen, FileQuestion, ScanLine, ShieldCheck, Trophy } from 'lucide-react'
import { Underlined } from '../../components/board/MarkerStroke'

/** What the inked pane says beside the sign-in, forgot-password and reset screens. */
export const SIGN_IN_ASIDE = {
  line: <>من أول درس لحد الشهادة.. كل رحلة التعلّم في <Underlined>مكان واحد</Underlined>.</>,
  sheets: [
    { icon: FileQuestion, ink: 'blue', title: 'امتحان إلكتروني', text: 'تصحيح فوري ونتيجة مفصّلة' },
    { icon: ScanLine, ink: 'mint', title: 'حضور بالـ QR', text: 'اتسجل الحضور في ثانية' },
    { icon: Award, ink: 'sun', title: 'شهادة إتمام', text: 'بتتصدر أول ما الكورس يخلص' },
  ],
}

const REGISTER_SHEETS = [
  { icon: BookOpen, ink: 'blue', title: 'اختار مدرسك وكورسك', text: 'المادة وسنتك بتتحدد لوحدها من الكورس اللي اخترته' },
  { icon: ShieldCheck, ink: 'mint', title: 'حساب واحد لكل مدرسينك', text: 'نفس الإيميل مع أي مدرس تشترك معاه' },
  { icon: Trophy, ink: 'sun', title: 'كل جديد لسنتك بيوصلك', text: 'أي كورس المدرس ينزّله لسنتك بيظهرلك على طول' },
]

/** Beside the signup: names the teacher when the student came from a teacher's page. */
export const registerAside = (teacherName) => ({
  line: teacherName
    ? <>انضم لـ{teacherName} وابدأ <Underlined>من النهارده</Underlined></>
    : <>انضم لدروس وابدأ <Underlined>رحلتك التعليمية</Underlined></>,
  sheets: REGISTER_SHEETS,
})
