let added = 0
/** The server's ceiling for one package. */
export const MAX_MEMBERS = 12
const MEMBER_FIELDS = ['academyId', 'displayName', 'subject', 'photoUrl', 'introVideoUrl']
const TEXT_FIELDS = ['slug', 'name', 'tagline', 'description', 'instapayNumber', 'vodafoneCashNumber', 'paymentNote']

/** `key` follows a teacher through reordering, so a photo still uploading lands on the right one. It is never sent. */
export const blankMember = () => ({ key: `new-${++added}`, academyId: null, displayName: '', subject: '', photoUrl: '', introVideoUrl: '' })

export const blankBundle = () => ({
  id: null, slug: '', name: '', tagline: '', description: '', published: true, sortOrder: 0, members: [],
  price: '', instapayNumber: '', vodafoneCashNumber: '', paymentNote: '',
})

/** A saved package as something to edit. The same package always gives the same keys. */
export const toDraft = (bundle) => ({ ...bundle, members: bundle.members.map((m, i) => ({ ...m, key: m.key || `m-${i}` })) })

/** The request body for saving: only what can be edited, numbers as numbers, and no price means "not for sale". */
export const bundleBody = (form) => ({
  ...Object.fromEntries(TEXT_FIELDS.map((k) => [k, (form[k] || '').trim()])),
  published: Boolean(form.published),
  sortOrder: Number(form.sortOrder) || 0,
  price: form.price === '' || form.price == null ? null : Number(form.price),
  members: form.members.map((m) => Object.fromEntries(MEMBER_FIELDS.map((k) => [k, typeof m[k] === 'string' ? m[k].trim() : m[k] ?? null]))),
})

/** Whether the form holds edits the saved package does not. */
export const bundleChanged = (form, saved) => JSON.stringify(bundleBody(form)) !== JSON.stringify(bundleBody(saved))

/**
 * What stops a package from being saved, next to the field it belongs to: `fields` by name, `members` by teacher key.
 * An empty price is a choice (a display page); a zero or a minus is a slip.
 */
export function bundleProblems(form) {
  const fields = {}, members = {}
  if (!form.name?.trim()) fields.name = 'اكتب اسم الباقة'
  const slug = form.slug?.trim() || ''
  if (!slug) fields.slug = 'اكتب رابط الصفحة'
  else if (!/^[a-z0-9]+(-[a-z0-9]+)*$/i.test(slug)) fields.slug = 'حروف إنجليزية وأرقام وشرطة بس. مثال: top-science'
  if (form.price !== '' && form.price != null && !(Number(form.price) > 0)) fields.price = 'السعر لازم يكون أكبر من صفر. لو مش للبيع سيبه فاضي.'
  else if (Number(form.price) > 1_000_000) fields.price = 'السعر أكبر من المسموح'
  if (!form.members.length) fields.members = 'ضيف مدرس واحد على الأقل'
  const linked = new Set()
  for (const m of form.members) {
    const found = {}
    if (m.academyId && linked.has(m.academyId)) found.academyId = 'المدرس ده مضاف في الباقة قبل كده'
    if (m.academyId) linked.add(m.academyId)
    if (!m.subject?.trim()) found.subject = 'اكتب المادة'
    if (m.introVideoUrl?.trim() && !/^(https:\/\/\S+|\/videos\/[\w.-]+\.mp4)$/.test(m.introVideoUrl.trim())) found.introVideoUrl = 'الرابط لازم يبدأ بـ https://'
    if (Object.keys(found).length) members[m.key] = found
  }
  const section = ['name', 'slug', 'price'].some((k) => fields[k]) ? 'details' : fields.members || Object.keys(members).length ? 'teachers' : null
  return { fields, members, section }
}

const teachersOpen = (bundle) => bundle.members.filter((m) => m.open).length

/** A package can be sold once it has a price and a teacher whose page is open: the same rule the server keeps. */
export const canSell = (bundle) => Number(bundle.price) > 0 && teachersOpen(bundle) > 0

/** What is still missing before students can buy a saved package, in the order to do it. Empty when it is ready. */
export function bundleTodo(bundle) {
  const todo = []
  if (!teachersOpen(bundle)) todo.push({ key: 'teachers', section: 'teachers', text: 'اربط مدرس واحد على الأقل بصفحته المنشورة', why: 'من غيره الباقة مش هتفتح حاجة للطالب' })
  if (!(Number(bundle.price) > 0)) todo.push({ key: 'price', section: 'details', field: 'price', text: 'حدد سعر الباقة', why: 'من غير سعر بتفضل صفحة عرض بس' })
  else if (!bundle.instapayNumber && !bundle.vodafoneCashNumber) todo.push({ key: 'pay', section: 'details', field: 'instapayNumber', text: 'ضيف رقم للتحويل', why: 'الطالب مش شايف يحوّل الفلوس على فين' })
  if (!bundle.published) todo.push({ key: 'published', section: 'details', field: 'published', text: 'اظهر الباقة للزوار', why: 'هي مخفية دلوقتي، وصفحة الاشتراك مقفولة' })
  if (canSell(bundle) && !bundle.unusedCodes) todo.push({ key: 'codes', section: 'codes', text: 'اعمل أكواد للطلاب', why: 'مفيش ولا كود متاح تبعته بعد التحويل' })
  return todo
}
