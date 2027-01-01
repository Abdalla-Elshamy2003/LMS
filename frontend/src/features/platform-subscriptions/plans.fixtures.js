// Test data only: catalogue rows in the exact shape GET /api/public/platform/plans returns. Never import from the app.
import { findPlan, toPlans } from './plans.js'

const limited = (value) => ({ mode: 'LIMITED', value })
const fixed = (id, key, name, price, teachers, students, storageBytes, extra, eligibleAccountTypes) => ({
  id, code: key.toUpperCase(), name, price, currency: 'EGP',
  catalogue: {
    key, pricingMode: 'FIXED', availability: 'PUBLISHED', purchasable: true,
    terms: {
      billingPeriod: 'CALENDAR_MONTH', eligibleAccountTypes, teacherSeats: limited(teachers), activeStudents: limited(students),
      storageBytes: limited(storageBytes), additionalStudentPrice: extra, features: {}, restrictions: {}, version: 1, effectiveAt: '2026-11-01T00:00:00Z',
    },
  },
})

export const ROWS = [
  fixed(1, 'starter', 'Starter', 499, 1, 100, 1e11, 10, ['TEACHER']),
  fixed(2, 'growth', 'Growth', 999, 3, 300, 3e11, 7, ['TEACHER', 'CENTER']),
  fixed(3, 'academy', 'Academy', 1999, 10, 1000, 1e12, 5, ['TEACHER', 'CENTER']),
  {
    id: 4, code: 'ENTERPRISE', name: 'Enterprise', price: null, currency: 'EGP',
    catalogue: {
      key: 'enterprise', pricingMode: 'QUOTE', availability: 'PUBLISHED', purchasable: false,
      terms: { eligibleAccountTypes: ['CENTER'], version: 1, effectiveAt: '2026-11-01T00:00:00Z' },
    },
  },
]
/** A plan published before the structured catalogue: a price, and no terms at all. */
export const LEGACY_ROW = { id: 9, code: 'OLD_PLAN', name: 'Old', price: 300, currency: 'EGP', catalogue: { key: null, pricingMode: null, terms: null, availability: 'LEGACY_INCOMPLETE', purchasable: false } }

export const PLANS = toPlans(ROWS)
export const planByKey = (key) => findPlan(PLANS, key)
