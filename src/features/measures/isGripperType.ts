/** A gripper (chuck) type: the built-in one, or one the user created and named "Gripper…" / "Chuck…". */
export const isGripperType = (type?: { builtinKey?: string; name?: string }) =>
  !!type && (type.builtinKey === 'chuck' || (!type.builtinKey && /gripper|chuck|mandril|mandrino/i.test(type.name ?? '')))
