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

// #get new stamp - the link inside the truck's stamp qr. scanning it in the app reads the code,
// scanning it with the normal camera opens the #/stamp page instead
export function stampLink(code) {
  const { origin, pathname } = window.location
  return `${origin}${pathname}#/stamp?c=${code}`
}

// #get new stamp - pulls the truck's stamp code out of a scanned qr (the stamp link) or typed text.
// codes are 8 letters/numbers. null if it doesn't look like one.
// real codes only use 0-9 and A-F, so an O is always a misread zero, and an I or L is a one
export function stampCodeFrom(text) {
  if (typeof text !== 'string') return null
  const query = text.split('#')[1]?.split('?')[1]
  const code = (query ? new URLSearchParams(query).get('c') : text)?.trim().toUpperCase()
    .replaceAll('O', '0').replace(/[IL]/g, '1')
  return code && /^[A-Z0-9]{8}$/.test(code) ? code : null
}
