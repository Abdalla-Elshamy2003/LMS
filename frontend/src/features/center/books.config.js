/** A reservation's life: reserved from the student's card page, then handed over at the desk or cancelled. */
export const RESERVATION_STATUS = {
  RESERVED: { label: 'محجوز', tone: 'warning' },
  DELIVERED: { label: 'اتسلم', tone: 'success' },
  CANCELLED: { label: 'اتلغى', tone: 'neutral' },
}
