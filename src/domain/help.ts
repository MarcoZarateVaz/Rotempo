import type { Job, TeamHelp, TimeEntry } from './types'

/** Time worked for another team (1.67). On the technician's own phone the mark is on the job; on the others it came with each session. */
export const entryHelp = (e: TimeEntry, job?: Pick<Job, 'help'>): TeamHelp | undefined => (e.kind === 'work' ? e.help ?? (job?.help ? { to: job.help } : undefined) : undefined)

/** Who is helping whom on a job, each pair once. */
export const jobHelp = (job: Pick<Job, 'help' | 'sources'>): TeamHelp[] => {
  const all = [...(job.help ? [{ to: job.help }] : []), ...Object.values(job.sources ?? {}).flatMap((s) => s.help ?? [])] as TeamHelp[]
  return [...new Map(all.map((h) => [`${h.from ?? ''}|${h.to}`, h])).values()]
}

/** "Ayuda de La Cotorrisa a Norte": the same words on every screen, the PDF and Excel. */
export const helpText = (t: (k: string, o: Record<string, string>) => string, h: TeamHelp) => (h.from ? t('help.fromTo', { from: h.from, to: h.to }) : t('help.to', { to: h.to }))
