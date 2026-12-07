// #day card - tapping a day on the calendar blows it up into this card (customers).
// past days show the full spot, the next 7 days only the city, today shows the open truck if it's open
import { useEffect } from 'react'
import DirectionsButton from './DirectionsButton.jsx'
import { addDays, fullPlace } from '../lib/scheduleDays.js'
import { DEFAULT_CLOSE, DEFAULT_OPEN, formatClock, shiftPhotoUrl } from '../lib/shifts.js'
import './DayCard.css'

// "Tuesday" + "December 8, 2026" (dates are plain days, so UTC keeps the phone's time zone out of it)
const fmt = (iso, options) => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', ...options }).format(new Date(`${iso}T00:00:00Z`))

export default function DayCard({ date, row, today, shift, onClose }) {
  // escape closes it
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const past = date < today
  const label = date === today ? 'Today' : date === addDays(today, 1) ? 'Tomorrow' : fmt(date, { weekday: 'long' })
  const openNow = date === today && shift // truck is open right now
  const photo = openNow ? shiftPhotoUrl(shift.photo_path) : null

  // the big line in the middle
  let main
  let kind = 'stop'
  if (openNow) main = shift.spot_name || row?.city || 'Open now'
  else if (row?.resting_up) { main = 'Resting up'; kind = 'quiet' }
  else if (row?.city) main = past ? fullPlace(row) : row.city
  else { main = past ? 'No stop' : 'To be announced'; kind = 'quiet' }

  // smaller lines under it
  let details = []
  let hours = false // upcoming stop: show "Hours 6–11" + "(Hours subject to change)"
  if (openNow) details = [`Open now until ${formatClock(shift.close_time || DEFAULT_CLOSE)}`]
  else if (!past && row?.city && !row.resting_up) {
    hours = true
    details = ['Exact spot posted when we open']
  } else if (past && row?.city && !row.resting_up) details = ['Where we were']

  return (
    // tapping the dark background closes it
    <div className="day-card" onClick={onClose}>
      <article className={`day-card__panel${past ? ' day-card__panel--past' : ''}`} role="dialog" aria-modal="true"
        aria-labelledby="day-card-title" onClick={(e) => e.stopPropagation()}>
        <header className="day-card__head">
          <p className="day-card__weekday">{label}</p>
          <h2 id="day-card-title" className="day-card__date">{fmt(date, { month: 'long', day: 'numeric', year: 'numeric' })}</h2>
        </header>
        {photo && <img className="day-card__photo" src={photo} alt="The truck at today's spot" />}
        <div className="day-card__body">
          {openNow && <p className="day-card__badge">We're open</p>}
          <p className={`day-card__main day-card__main--${kind}`}>{main}</p>
          {/* #shift hours - normal hours, the owner can change them the day of */}
          {hours && (
            <p className="day-card__hours">
              Hours {formatClock(DEFAULT_OPEN).replace(/ [ap]\.m\./, '')}–{formatClock(DEFAULT_CLOSE).replace(/ [ap]\.m\./, '')}
              <small className="day-card__fine">(Hours subject to change)</small>
            </p>
          )}
          {details.map((d) => <p key={d} className="day-card__detail">{d}</p>)}
          {/* #directions - only while open */}
          {openNow && <DirectionsButton shift={shift} />}
        </div>
        <button type="button" className="day-card__close" onClick={onClose}>Close</button>
      </article>
    </div>
  )
}
