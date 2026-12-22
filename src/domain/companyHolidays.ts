/**
 * Days the company is closed (its "2026 Holiday Schedule"), added once to the holidays of the work schedule.
 * 2027 is not published yet: Joker expects the same days, so those dates are worked out with the same rules and
 * can be changed in Settings > Work schedule. July 4, 2027 is a Sunday: the Monday after is taken off.
 */
export const COMPANY_HOLIDAYS = {
  '2026-04-03': 'goodFriday',
  '2026-05-25': 'memorialDay',
  '2026-07-03': 'independenceDay',
  '2026-09-07': 'laborDay',
  '2026-11-26': 'thanksgiving',
  '2026-11-27': 'thanksgivingFriday',
  '2026-12-24': 'christmasEve',
  '2026-12-25': 'christmas',
  '2026-12-31': 'newYearsEve',
  '2027-01-01': 'newYear',
  '2027-03-26': 'goodFriday',
  '2027-05-31': 'memorialDay',
  '2027-07-05': 'independenceDay',
  '2027-09-06': 'laborDay',
  '2027-11-25': 'thanksgiving',
  '2027-11-26': 'thanksgivingFriday',
  '2027-12-24': 'christmasEve',
  '2027-12-25': 'christmas',
  '2027-12-31': 'newYearsEve',
  '2028-01-01': 'newYear',
} as const

/** Translation key (schedule.holidayNames.*) of a company holiday; undefined for a day added by hand. */
export const holidayName = (day: string): string | undefined => (COMPANY_HOLIDAYS as Record<string, string>)[day]
