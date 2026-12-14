// #stamp art - popup that shows a hand-drawn stamp big, with the city, date and artist
import { useEffect } from 'react'
import { stampArt } from '../lib/stampArt.js'
import { formatStampDate } from '../lib/stamps.js'
import './QrSheet.css'
import './StampSheet.css'

export default function StampSheet({ stamp, onClose }) {
  const art = stampArt(stamp)

  // escape closes it
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    // tap outside to close
    <div className="qr-sheet" role="dialog" aria-modal="true" aria-labelledby="stamp-sheet-title" onClick={onClose}>
      <div className="qr-sheet__sheet" onClick={(e) => e.stopPropagation()}>
        <h2 id="stamp-sheet-title" className="qr-sheet__title">{stamp.city}</h2>
        <img className="stamp-art-big" src={art.image} alt={`${art.name} stamp`} width="560" height="560" />
        <p className="qr-sheet__text">
          {formatStampDate(stamp.date)}
          {art.artist && <><br />Art by {art.artist}</>}
        </p>
        {/* done button */}
        <button type="button" className="qr-sheet__close" onClick={onClose}>Done</button>
      </div>
    </div>
  )
}
