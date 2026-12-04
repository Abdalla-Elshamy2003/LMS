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

export const CODE_STATUS = {
  UNUSED: { label: 'متاح', tone: 'success' },
  USED: { label: 'اتستخدم', tone: 'brand' },
  REVOKED: { label: 'ملغي', tone: 'neutral' },
}
