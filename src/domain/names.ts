/** Same text whatever the case and the spaces around it. */
export const exactName = (s: unknown) => String(s ?? '').trim().toLowerCase()

/**
 * For comparing names typed by hand on different phones: case, accents, spaces and dashes don't count,
 * so "VP 730", "VP-730" and "vp730" are one model, and "José" and "Jose" one person. Other signs do count
 * ("6.3" is not "63").
 */
export const looseName = (s: unknown) =>
  exactName(s).normalize('NFD').replace(/\p{M}+/gu, '').replace(/[\s\-_\u2010-\u2015]+/g, '') || exactName(s)

/** Every word typed is somewhere in these texts. Accents, dashes and spaces don't count: "vp730" finds "VP 730". */
export const matchesSearch = (typed: string, texts: readonly unknown[]) => {
  const all = texts.map(looseName).join('|')
  return exactName(typed).split(/\s+/).every((w) => all.includes(looseName(w)))
}

/** The item with that name: written exactly the same if there is one, else the same but for accents, spaces and dashes. */
export function findByName<T>(list: readonly T[], name: unknown, get: (x: T) => unknown = (x) => (x as { name?: string }).name): T | undefined {
  if (!exactName(name)) return undefined
  return list.find((x) => exactName(get(x)) === exactName(name)) ?? list.find((x) => !!exactName(get(x)) && looseName(get(x)) === looseName(name))
}

/** The same person, known by id: their id here, or one they have on another phone (see Person.phoneIds). Names don't count. */
export function knownPerson<T extends { id: string; phoneIds?: string[] }>(list: readonly T[], p: { id: string; phoneIds?: string[] }): T | undefined {
  return list.find((x) => x.id === p.id) ?? list.find((x) => x.phoneIds?.includes(p.id) || p.phoneIds?.includes(x.id) || x.phoneIds?.some((i) => p.phoneIds?.includes(i)))
}
