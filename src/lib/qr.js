// #passport qr code - makes and reads qr codes
import { useEffect, useState } from 'react'
import QRCode from 'qrcode'

// turns text into a qr image (data url). failed is true if it couldn't make one
export function useQrImage(text) {
  const [qr, setQr] = useState({ src: null, failed: false })

  useEffect(() => {
    if (!text) return
    let cancelled = false
    QRCode.toDataURL(text, { errorCorrectionLevel: 'L', margin: 2, width: 560 }) // L = lowest error correction so it fits more data
      .then((src) => !cancelled && setQr({ src, failed: false }))
      .catch(() => !cancelled && setQr({ src: null, failed: true }))
    return () => { cancelled = true } // don't update if the popup already closed
  }, [text])

  return qr
}

// #move stamps - pulls the stamp data out of a scanned code. the code is usually the
// whole transfer link (...#/import?d=1.xxx) but plain "1.xxx" text works too
export function stampDataFrom(text) {
  if (typeof text !== 'string') return null
  if (text.startsWith('1.')) return text
  const query = text.split('#')[1]?.split('?')[1]
  return query ? new URLSearchParams(query).get('d') : null
}
