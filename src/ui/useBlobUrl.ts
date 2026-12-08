import { useEffect, useState } from 'react'

/** Object URL for a Blob, revoked on unmount (images stay local; blob: URLs never leave the device). */
export function useBlobUrl(blob?: Blob): string | undefined {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!blob || !blob.size) return setUrl(undefined)
    const u = URL.createObjectURL(blob)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [blob])
  return url
}
