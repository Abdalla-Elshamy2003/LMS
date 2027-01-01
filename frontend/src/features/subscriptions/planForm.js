// What a plan sells and what its form must have before it can be saved (the server checks the same).

/** Every length this plan is sold for, shortest first: [{ months, price }]. */
export const planLengths = (plan) => [{ months: plan.months, price: plan.finalPrice ?? plan.price }, ...(plan.extraOptions || [])]
  .sort((a, b) => a.months - b.months)

const priced = (v) => Number.isFinite(Number(v)) && Number(v) > 0
const wholeMonths = (v) => Number.isInteger(Number(v)) && Number(v) >= 1 && Number(v) <= 24

/** Errors by field: `price`, `months`, and `extras` by row. An extra length left without a price is said, never dropped. */
export function planProblems(form, extras) {
  const errors = {}
  if (form.price !== '' && !priced(form.price)) errors.price = 'السعر لازم يكون أكبر من صفر'
  else if (form.price === '' && extras.length > 0) errors.price = 'اكتب السعر الأساسي الأول'
  if (!wholeMonths(form.months)) errors.months = 'من شهر لـ ٢٤ شهر'
  const rows = {}
  extras.forEach((x, i) => {
    if (!priced(x.price)) rows[i] = 'اكتب سعر المدة دي أو شيلها'
    else if (Number(x.months) === Number(form.months)) rows[i] = 'دي نفس المدة الأساسية'
  })
  if (Object.keys(rows).length) errors.extras = rows
  return errors
}
