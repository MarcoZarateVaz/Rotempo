/** A head type: the built-in one, or one the user created and named "Cabezal…" / "Head…". */
export const isHeadType = (type?: { builtinKey?: string; name?: string }) =>
  !!type && (type.builtinKey === 'head' || (!type.builtinKey && /cabezal|head|testa/i.test(type.name ?? '')))
