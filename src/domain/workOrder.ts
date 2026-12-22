/**
 * Work order numbers (1.40, Joker 2026-12-21): always "WO-" and 6 digits, e.g. WO-104172.
 * The lead joins the technicians' files by this number (and the model), so every phone
 * must write it the same way: the form only takes the 6 digits.
 */
export const WO_PREFIX = 'WO-'
export const WO_DIGITS = 6

/** Just the digits someone typed, at most 6 ("wo-10 4172" -> "104172"). */
export const woDigits = (s: string) => s.replace(/\D/g, '').slice(0, WO_DIGITS)

/** Digits typed past the 6 that fit, so the form can say they were left out. */
export const woExtraDigits = (s: string) => s.replace(/\D/g, '').slice(WO_DIGITS)

export const isWorkOrderDigits = (d: string) => new RegExp(`^\\d{${WO_DIGITS}}$`).test(d)

/**
 * The one spelling of an order number: "wo 104172", "WO104172", "104172" -> "WO-104172".
 * Anything else (orders typed before the rule) is kept as typed, trimmed.
 */
export function normalizeOrder(s?: string): string | undefined {
  const v = s?.trim()
  if (!v) return undefined
  const m = /^(?:w\.?\s*o\.?)?[\s#-]*(\d{6})$/i.exec(v)
  return m ? `${WO_PREFIX}${m[1]}` : v
}

/** For comparing two order numbers: same work order whatever the spelling. */
export const orderKey = (s?: string) => (normalizeOrder(s) ?? '').toUpperCase()
