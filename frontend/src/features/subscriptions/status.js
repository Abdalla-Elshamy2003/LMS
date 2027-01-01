/** How a year-and-subject subscription is doing, in words, with the tone for the kit's `<Tag>`. */
export const SUBSCRIPTION_STATUS = {
  ACTIVE: { label: 'شغال', tone: 'success' },
  PENDING: { label: 'مستني الدفع', tone: 'warning' },
  ENDED: { label: 'خلص', tone: 'neutral' },
  REJECTED: { label: 'اترفض', tone: 'danger' },
  CANCELLED: { label: 'متوقف', tone: 'danger' },
}

export const subscriptionStatus = (status) => SUBSCRIPTION_STATUS[status] || { label: status, tone: 'neutral' }
