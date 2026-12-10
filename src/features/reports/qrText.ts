// Kept apart from qr.ts so reading a label does not load the QR generator.

/** The piece id inside a Rotempo QR label (".../#/admin/items/<id>"), or null for any other code. */
export function itemIdFromQr(text: string): string | null {
  const m = /#\/admin\/items\/([\w-]+)/.exec(text)
  return m ? m[1]! : null
}
