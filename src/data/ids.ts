/** UUID v4 generator; crypto.randomUUID is available in every supported browser. */
export const newId = (): string => crypto.randomUUID()
export const now = (): number => Date.now()
