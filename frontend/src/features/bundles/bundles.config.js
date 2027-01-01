export const blankMember = () => ({ academyId: null, displayName: '', subject: '', photoUrl: '', introVideoUrl: '' })

export const blankBundle = () => ({
  id: null, slug: '', name: '', tagline: '', description: '', published: true, sortOrder: 0, members: [blankMember()],
  price: '', instapayNumber: '', vodafoneCashNumber: '', paymentNote: '',
})

/** The request body for saving a bundle: numbers as numbers, and no price means "not for sale". */
export const bundleBody = (form) => ({
  ...form,
  sortOrder: Number(form.sortOrder) || 0,
  price: form.price === '' || form.price == null ? null : Number(form.price),
})

/** What stops a bundle from being saved, or ''. An empty price is a choice (a display page); a zero or a minus is a slip. */
export const bundleProblem = (form) => {
  if (!form.name?.trim()) return 'اكتب اسم الباقة'
  if (form.price !== '' && form.price != null && !(Number(form.price) > 0)) return 'سعر الباقة لازم يكون أكبر من صفر. لو مش للبيع سيبه فاضي.'
  return ''
}

/** Whether the form holds edits the saved bundle does not. */
export const bundleChanged = (form, saved) => JSON.stringify(bundleBody(form)) !== JSON.stringify(bundleBody(saved))

export const CODE_STATUS = {
  UNUSED: { label: 'متاح', tone: 'success' },
  USED: { label: 'اتستخدم', tone: 'brand' },
  REVOKED: { label: 'ملغي', tone: 'neutral' },
}
