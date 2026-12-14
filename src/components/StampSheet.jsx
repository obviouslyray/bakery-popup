// #stamp art - popup that shows a hand-drawn stamp big, with the city, date and artist
import { useEffect } from 'react'
import { useMonthArtist } from '../lib/monthArtist.js'
import { useStampArt } from '../lib/stampArt.js'
import { formatStampDate } from '../lib/stamps.js'
import './QrSheet.css'
import './StampSheet.css'

export default function StampSheet({ stamp, onClose }) {
  const art = useStampArt()[stamp.date]
  const monthArtist = useMonthArtist(stamp.date) // #month artist - credit when the stamp doesn't have its own
  const artist = art?.artist || monthArtist?.name

  // escape closes it
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  if (!art) return null // an owner just took it off
  return (
    // tap outside to close
    <div className="qr-sheet" role="dialog" aria-modal="true" aria-labelledby="stamp-sheet-title" onClick={onClose}>
      <div className="qr-sheet__sheet" onClick={(e) => e.stopPropagation()}>
        <h2 id="stamp-sheet-title" className="qr-sheet__title">{stamp.city}</h2>
        <img className="stamp-art-big" src={art.image} alt={`${art.name} stamp`} crossOrigin="anonymous" width="560" height="560" />
        <p className="qr-sheet__text">
          {formatStampDate(stamp.date)}
          {artist && <><br />Art by {artist}</>}
        </p>
        {/* done button */}
        <button type="button" className="qr-sheet__close" onClick={onClose}>Done</button>
      </div>
    </div>
  )
}
