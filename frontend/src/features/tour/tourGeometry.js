/**
 * Pure layout maths for the tour: where the spotlight hole goes and where the card sits so it never covers
 * what it explains. All values are viewport pixels.
 */
export const EDGE = 8        // the hole and the card always keep this far from the screen edge
export const PAD = 8         // breathing room between the target and the spotlight ring
export const GAP = 56        // room between the ring and the card, wide enough for the pointer arrow
export const CARD_WIDTH = 420

export const isPhone = () => window.innerWidth < 640

/** The spotlight hole around a target box, kept fully inside the viewport so the ring is never cut off. */
export function holeFor(rect) {
  if (!rect) return null
  const vw = window.innerWidth, vh = window.innerHeight
  const left = Math.max(EDGE, rect.left - PAD)
  const top = Math.max(EDGE, rect.top - PAD)
  const right = Math.min(vw - EDGE, rect.left + rect.width + PAD)
  const bottom = Math.min(vh - EDGE, rect.top + rect.height + PAD)
  return { left, top, width: right - left, height: bottom - top }
}

/**
 * Where the step card goes. Phones: a sheet docked to the bottom, or to the top when the target sits low.
 * Larger screens: beside the target (the sidebar is on the right in RTL, so usually to its left), else below
 * or above it. Returns the card box and which side the pointer arrow comes from.
 */
export function placeCard(hole, cardHeight = 260) {
  const vw = window.innerWidth, vh = window.innerHeight
  if (isPhone()) {
    const sheet = { left: 12, width: vw - 24 }
    const low = hole && hole.top + hole.height > vh - cardHeight - 32
    return { box: low ? { ...sheet, top: 12 } : { ...sheet, top: vh - cardHeight - 12 }, side: null }
  }
  const width = Math.min(CARD_WIDTH, vw - EDGE * 2)
  if (!hole) return { box: { width, left: (vw - width) / 2, top: (vh - cardHeight) / 2 }, side: null }

  const clampTop = (top) => Math.max(EDGE + 4, Math.min(top, vh - cardHeight - EDGE - 4))
  const clampLeft = (left) => Math.max(EDGE + 4, Math.min(left, vw - width - EDGE - 4))
  const middle = hole.top + hole.height / 2 - cardHeight / 2

  if (hole.left - GAP - width > EDGE) return { box: { width, left: hole.left - GAP - width, top: clampTop(middle) }, side: 'right' }
  if (hole.left + hole.width + GAP + width < vw - EDGE) return { box: { width, left: hole.left + hole.width + GAP, top: clampTop(middle) }, side: 'left' }
  const below = hole.top + hole.height + GAP
  if (below + cardHeight < vh - EDGE) return { box: { width, left: clampLeft(hole.left + hole.width / 2 - width / 2), top: below }, side: 'top' }
  return { box: { width, left: clampLeft(hole.left + hole.width / 2 - width / 2), top: Math.max(EDGE, hole.top - GAP - cardHeight) }, side: 'bottom' }
}
