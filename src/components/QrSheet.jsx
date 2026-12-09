// #passport qr code - popup that shows a qr code (used for moving stamps + sharing the app)
import { useEffect } from 'react'
import { useQrImage } from '../lib/qr.js'
import './QrSheet.css'

// shows a qr code for url with a title and a little explanation.
// if there's no url it just shows the text
export default function QrSheet({ title, url, alt, children, onClose }) {
  const qr = useQrImage(url) // #passport qr code - the qr image, remade when the url changes

  // escape closes it
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    // tap outside to close
    <div className="qr-sheet" role="dialog" aria-modal="true" aria-labelledby="qr-sheet-title" onClick={onClose}>
      <div className="qr-sheet__sheet" onClick={(e) => e.stopPropagation()}>
        <h2 id="qr-sheet-title" className="qr-sheet__title">{title}</h2>

        {/* the qr code (or an error if it couldn't make one) */}
        {url && (
          <div className="qr-sheet__code">
            {qr.src && <img src={qr.src} alt={alt} />}
            {qr.failed && <p className="qr-sheet__text">Could not make the code. Please try again.</p>}
          </div>
        )}
        <p className="qr-sheet__text">{children}</p>

        {/* done button */}
        <button type="button" className="qr-sheet__close" onClick={onClose}>Done</button>
      </div>
    </div>
  )
}
