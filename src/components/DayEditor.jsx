// #schedule editor - owners tap a day on the month calendar to set the city, the spot, or mark it closed.
// the spot is optional, it can stay blank until it's permitted
import { useEffect, useState } from 'react'
import { CITY_MAX, SPOT_MAX, saveDay } from '../lib/schedule.js'
import { longDate } from '../lib/scheduleDays.js'
import StampEditor from './StampEditor.jsx'
import './DayEditor.css'

export default function DayEditor({ date, row, art, onClose }) {
  const [city, setCity] = useState(row?.city ?? '')
  const [spot, setSpot] = useState(row?.spot ?? '')
  const [resting, setResting] = useState(Boolean(row?.resting_up))
  const [stampOpen, setStampOpen] = useState(false) // #stamp art - add stamp popup on top of this one
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  // escape closes it
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && !busy && !stampOpen && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [busy, stampOpen, onClose])

  // clear = empty everything, then save (saveDay deletes the day)
  const save = async (values) => {
    setBusy(true)
    setError(null)
    try {
      await saveDay({ date, ...values })
      onClose()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  const onSubmit = (e) => {
    e.preventDefault()
    save({ city, spot, resting })
  }

  return (
    <>
    {/* tapping the dark background closes it */}
    <div className="day-sheet" onClick={() => !busy && onClose()}>
      <form className="day-sheet__panel" role="dialog" aria-modal="true" aria-labelledby="day-sheet-title"
        onClick={(e) => e.stopPropagation()} onSubmit={onSubmit} noValidate>
        <h2 id="day-sheet-title" className="day-sheet__title">{longDate(date)}</h2>

        <label className="day-sheet__rest">
          <input type="checkbox" checked={resting} disabled={busy} onChange={(e) => setResting(e.target.checked)} />
          Closed
        </label>

        {/* city + spot only matter if it's not a rest day */}
        <label className="day-sheet__field">
          City
          <input value={resting ? '' : city} onChange={(e) => setCity(e.target.value)} disabled={resting || busy}
            maxLength={CITY_MAX} placeholder="Colorado Springs" />
        </label>
        <label className="day-sheet__field">
          <span>Spot <span className="day-sheet__optional">(optional)</span></span>
          <input value={resting ? '' : spot} onChange={(e) => setSpot(e.target.value)} disabled={resting || busy}
            maxLength={SPOT_MAX} placeholder="Garden of the Gods" />
        </label>
        <p className="day-sheet__hint">
          Customers only see the city ahead of time. The spot shows up once the day is over.
          Leave it blank until it's permitted. Opening the truck fills it in.
        </p>

        {/* #stamp art - the drawing customers collect that day. saves by itself, separate from the city */}
        <button type="button" className="day-sheet__secondary day-sheet__stamp" onClick={() => setStampOpen(true)} disabled={busy}>
          {art && <img src={art.image} alt="" crossOrigin="anonymous" width="40" height="40" />}
          {art ? 'Change stamp' : 'Add stamp'}
        </button>

        {error && <p className="day-sheet__error" role="alert">{error}</p>}

        <div className="day-sheet__actions">
          <button type="submit" className="day-sheet__primary" disabled={busy}>{busy ? 'Saving...' : 'Save'}</button>
          <button type="button" className="day-sheet__secondary" onClick={onClose} disabled={busy}>Cancel</button>
        </div>
        {/* only if there's something saved to clear */}
        {row && (
          <button type="button" className="day-sheet__clear" disabled={busy}
            onClick={() => save({ city: '', spot: '', resting: false })}>
            Clear this day
          </button>
        )}
      </form>
    </div>
    {stampOpen && <StampEditor date={date} art={art} onClose={() => setStampOpen(false)} />}
    </>
  )
}
