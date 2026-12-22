import type { RotempoDB } from './db'
import { COMPANY_HOLIDAYS } from '../domain/companyHolidays'
import { addDays, live } from '../domain/time'
import { now } from './ids'

/** Holidays before this day were already over when the list was added (1.48.0). */
const ADDED_ON = '2026-12-22'

/**
 * 1.48: the company's holidays go into the work schedule, once per device: a day removed later stays removed, and
 * days added by hand are kept. A holiday that was already over and has recorded time is left out, so hours that
 * were already reported do not change.
 */
export async function addCompanyHolidays(db: RotempoDB): Promise<void> {
  await db.transaction('rw', [db.settings, db.timeEntries], async () => {
    const settings = await db.settings.get('app')
    if (!settings || settings.companyHolidays2027) return
    const entries = live(await db.timeEntries.toArray())
    const t = now()
    const worked = (day: string) => {
      const [y, m, d] = day.split('-').map(Number)
      const from = new Date(y!, m! - 1, d!).getTime()
      return entries.some((e) => e.startAt < addDays(from, 1) && (e.endAt ?? t) > from)
    }
    const days = Object.keys(COMPANY_HOLIDAYS).filter((day) => day >= ADDED_ON || !worked(day))
    const holidays = [...new Set([...(settings.workSchedule.holidays ?? []), ...days])].sort()
    await db.settings.put({ ...settings, workSchedule: { ...settings.workSchedule, holidays }, companyHolidays2027: true, updatedAt: t })
  })
}
