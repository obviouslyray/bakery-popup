// #open truck / #close truck - owner controls on the home page
import { useEffect, useState } from 'react'
import {
  addShiftPhoto, closeShift, DEFAULT_CLOSE, DEFAULT_OPEN, fetchStampCode, formatClock, formatShiftTime,
  getPhoneLocation, openShift, refreshShift, saveShiftLocation, shiftPhotoUrl, useOpenShift,
} from '../lib/shifts.js'
import { fetchTodaySpot } from '../lib/schedule.js'
import { stampLink } from '../lib/qr.js'
import QrSheet from './QrSheet.jsx'
import './ShiftControls.css'

// #open truck - popup for opening. where to find us + hours are required, location is optional.
// the photo gets added after opening (ShiftPhoto below)
function OpenTruckSheet({ onClose, openedMeanwhile }) {
  const [spotName, setSpotName] = useState('') // where to find us text
  const [openTime, setOpenTime] = useState(DEFAULT_OPEN) // #shift hours - starts at 6
  const [closeTime, setCloseTime] = useState(DEFAULT_CLOSE) // and 11
  const [location, setLocation] = useState({ state: 'none', value: null, message: '' }) // none/finding/found/failed
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  // #open truck - start with today's planned spot from the schedule, if there is one
  // (only if they haven't started typing yet)
  useEffect(() => {
    let cancelled = false
    fetchTodaySpot().then((spot) => { if (!cancelled && spot) setSpotName((typed) => typed || spot) }).catch(() => {})
    return () => { cancelled = true }
  }, [])

  // escape key closes it (unless it's in the middle of opening)
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && !busy && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [busy, onClose])

  // #open truck - "use my location" button
  const findLocation = async () => {
    setLocation({ state: 'finding', value: null, message: '' })
    try {
      const value = await getPhoneLocation()
      setLocation({ state: 'found', value, message: '' })
    } catch (err) {
      setLocation({ state: 'failed', value: null, message: err.message })
    }
  }

  // #open truck - "Open truck" button
  const onSubmit = async (e) => {
    e.preventDefault()
    const name = spotName.trim()
    if (!name) return setError('Add where to find you, like "Wash Park, east lot, by the boathouse".')
    // #shift hours - "HH:MM" strings compare fine as text
    if (!openTime || !closeTime) return setError('Add an open and a close time.')
    if (closeTime <= openTime) return setError('The close time has to be after the open time.')
    setBusy(true)
    setError(null)
    try {
      await openShift({ spotName: name, location: location.value, openTime, closeTime })
      onClose() // worked, close the popup
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    // tapping the dark background closes it
    <div className="shift-sheet" onClick={() => !busy && onClose()}>
      {/* stopPropagation so taps inside the panel don't close it */}
      <form className="shift-sheet__panel" role="dialog" aria-modal="true" aria-labelledby="shift-sheet-title"
        onClick={(e) => e.stopPropagation()} onSubmit={onSubmit} noValidate>
        <h2 id="shift-sheet-title" className="shift-sheet__title">Open the truck</h2>

        {/* if the other owner opened it while this popup was up */}
        {openedMeanwhile && (
          <p className="shift-sheet__error" role="alert">
            The truck was just opened{openedMeanwhile.spot_name ? ` at ${openedMeanwhile.spot_name}` : ''}, probably
            by the other owner. Cancel to see it.
          </p>
        )}

        <label className="shift-sheet__field">
          Where to find us
          <input value={spotName} onChange={(e) => setSpotName(e.target.value)} maxLength={80} autoFocus
            placeholder="Wash Park, east lot, by the boathouse" required />
        </label>

        {/* #shift hours - open + close time side by side, 6 and 11 unless changed */}
        <div className="shift-sheet__times">
          <label className="shift-sheet__field">
            Opens
            <input type="time" value={openTime} onChange={(e) => setOpenTime(e.target.value)} step="900" required />
          </label>
          <label className="shift-sheet__field">
            Closes
            <input type="time" value={closeTime} onChange={(e) => setCloseTime(e.target.value)} step="900" required />
          </label>
        </div>

        {/* location button, or a checkmark message once it's found */}
        <div className="shift-sheet__field">
          <span>Location</span>
          {location.state === 'found' ? (
            <p className="shift-sheet__ok">Location added (within about {location.value.accuracy} m).</p>
          ) : (
            <button type="button" className="shift-sheet__secondary" onClick={findLocation}
              disabled={busy || location.state === 'finding'}>
              {location.state === 'finding' ? 'Finding your location...' : 'Use my location'}
            </button>
          )}
          {location.state === 'failed' && <p className="shift-sheet__hint">{location.message} You can still open without it.</p>}
        </div>

        {error && <p className="shift-sheet__error" role="alert">{error}</p>}

        <div className="shift-sheet__actions">
          <button type="submit" className="shift-sheet__primary" disabled={busy}>
            {busy ? 'Opening...' : 'Open truck'}
          </button>
          <button type="button" className="shift-sheet__secondary" onClick={onClose} disabled={busy}>Cancel</button>
        </div>
      </form>
    </div>
  )
}

// #shift photo - once open, owners add (or replace) a photo of the truck at the spot.
// opens the camera on phones. customers see it in the calendar's currently card
function ShiftPhoto({ shift }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const photo = shiftPhotoUrl(shift.photo_path)

  const pickPhoto = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = '' // reset so picking the same photo again still works
    if (!file) return
    setBusy(true)
    setError(null)
    try {
      await addShiftPhoto(shift, file)
    } catch (err) {
      setError(err.message)
    }
    setBusy(false)
  }

  return (
    <div className="shift-photo">
      {photo
        ? <img src={photo} alt="Photo of the truck at today's spot" width="56" height="56" />
        : <span className="shift-photo__empty">No photo</span>}
      {/* label instead of a button so tapping it opens the file picker */}
      <label className={`shift-controls__button shift-controls__button--plain shift-photo__pick${busy ? ' is-busy' : ''}`}>
        {busy ? 'Uploading...' : photo ? 'Replace photo' : 'Add photo'}
        <input type="file" accept="image/*" onChange={pickPhoto} disabled={busy} hidden />
      </label>
      {error && <p className="shift-controls__error" role="alert">{error}</p>}
    </div>
  )
}

// #shift location - once open, owners can add the gps spot if they skipped it, or update it
// if it was off or the truck moved. customers' get directions button uses it
function ShiftLocation({ shift }) {
  const [step, setStep] = useState('idle') // idle/finding/saving
  const [accuracy, setAccuracy] = useState(null) // meters, shown after it saves
  const [error, setError] = useState(null)
  const hasLocation = shift.lat != null && shift.lng != null

  const save = async () => {
    setError(null)
    setAccuracy(null)
    try {
      setStep('finding')
      const location = await getPhoneLocation()
      setStep('saving')
      await saveShiftLocation(shift.id, location)
      setAccuracy(location.accuracy)
    } catch (err) {
      setError(err.message)
    }
    setStep('idle')
  }

  const label = hasLocation ? 'Update location' : 'Add location'
  return (
    <>
      <button type="button" className="shift-controls__button shift-controls__button--plain" onClick={save}
        disabled={step !== 'idle'}>
        {step === 'finding' ? 'Finding your location...' : step === 'saving' ? 'Saving...' : label}
      </button>
      {accuracy != null && (
        <p className="shift-sheet__ok" role="status">Location saved (within about {accuracy} m).</p>
      )}
      {!hasLocation && step === 'idle' && !error && (
        <p className="shift-sheet__hint">No location yet, so customers can't get directions.</p>
      )}
      {error && <p className="shift-controls__error" role="alert">{error}</p>}
    </>
  )
}

// #get new stamp - once open, owners show this qr at the window. customers scan it with
// Get new stamp on the passport. the code is new every shift, so old screenshots stop working
function StampCode({ shift }) {
  const [code, setCode] = useState(null) // the shift's stamp code once loaded
  const [showing, setShowing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  const show = async () => {
    setBusy(true)
    setError(null)
    try {
      setCode(await fetchStampCode(shift.id))
      setShowing(true)
    } catch {
      setError('Could not load the stamp code. Check the connection and try again.')
    }
    setBusy(false)
  }

  return (
    <>
      <button type="button" className="shift-controls__button shift-controls__button--plain" onClick={show} disabled={busy}>
        {busy ? 'Loading...' : 'Show stamp code'}
      </button>
      {error && <p className="shift-controls__error" role="alert">{error}</p>}
      {showing && code && (
        <QrSheet title="Today's stamp code" url={stampLink(code)} alt="QR code for today's passport stamp"
          onClose={() => setShowing(false)}>
          Customers open the app, tap Get new stamp on the Passport, and scan this.
          Or they can type the code:
          <span className="stamp-code__text">{code}</span>
        </QrSheet>
      )}
    </>
  )
}

// owner panel on home: open the truck or close it
export default function ShiftControls() {
  const { status, shift } = useOpenShift()
  const [sheetOpen, setSheetOpen] = useState(false) // open truck popup showing?
  const [confirmClose, setConfirmClose] = useState(false) // "close the truck now?" showing?
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  // #close truck - runs when they confirm
  const onClose = async () => {
    setBusy(true)
    setError(null)
    try {
      await closeShift(shift.id)
      setConfirmClose(false)
    } catch (err) {
      setError(err.message)
    }
    setBusy(false)
  }

  // what to show depends on the status
  let body
  if (status === 'loading') {
    body = <p className="shift-controls__status">Checking the truck...</p>
  } else if (status === 'error') {
    // couldn't reach the database
    body = (
      <>
        <p className="shift-controls__status">Can't confirm whether the truck is open.</p>
        <button type="button" className="shift-controls__button" onClick={refreshShift}>Try again</button>
      </>
    )
  } else if (status === 'closed') {
    // #open truck - closed, show the open button
    body = (
      <>
        <p className="shift-controls__status">The truck is closed.</p>
        <button type="button" className="shift-controls__button" onClick={() => setSheetOpen(true)}>
          Open the truck
        </button>
      </>
    )
  } else {
    // #close truck - open, show when it opened + close button
    body = (
      <>
        <p className="shift-controls__status">
          <strong>Open</strong> since {formatShiftTime(shift.opened_at)}
          {shift.spot_name && <> at {shift.spot_name}</>}
          {shift.close_time && <>, until {formatClock(shift.close_time)}</>}
        </p>
        {/* #shift photo - add the photo now that they're set up */}
        <ShiftPhoto shift={shift} />
        {/* #shift location - add or fix the gps spot */}
        <ShiftLocation shift={shift} />
        {/* #get new stamp - qr customers scan for today's stamp */}
        <StampCode shift={shift} />
        {error && <p className="shift-controls__error" role="alert">{error}</p>}
        {/* asks first so it doesn't get closed by accident */}
        {confirmClose ? (
          <div className="shift-controls__confirm">
            <p>Close the truck now?</p>
            <button type="button" className="shift-controls__button shift-controls__button--danger"
              onClick={onClose} disabled={busy}>
              {busy ? 'Closing...' : 'Close'}
            </button>
            <button type="button" className="shift-controls__button shift-controls__button--plain"
              onClick={() => setConfirmClose(false)} disabled={busy}>
              Keep open
            </button>
          </div>
        ) : (
          <button type="button" className="shift-controls__button" onClick={() => setConfirmClose(true)}>
            Close the truck
          </button>
        )}
      </>
    )
  }

  // the popup is outside the if/else above so it doesn't reset what the owner typed
  // if the status changes while it's open (like the other owner opening first)
  return (
    <div className="shift-controls">
      {body}
      {sheetOpen && (
        <OpenTruckSheet onClose={() => setSheetOpen(false)} openedMeanwhile={status === 'open' ? shift : null} />
      )}
    </div>
  )
}
