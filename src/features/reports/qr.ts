import QRCode from 'qrcode'

/** Link a phone camera can open to land on the piece (same installed app/origin). */
export const itemLink = (itemId: string) => `${location.origin}${location.pathname}#/admin/items/${itemId}`

/** QR as a data URL, generated on the device (no online QR service). */
export const qrDataUrl = (text: string) => QRCode.toDataURL(text, { errorCorrectionLevel: 'M', margin: 1, width: 320 })
