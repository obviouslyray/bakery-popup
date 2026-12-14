// #get new stamp - popup on the passport for collecting a stamp at the truck.
// scan the truck's qr inside the app (or type the code under it). supabase checks the code
// belongs to the shift that's open right now, then the stamp gets saved on this phone
import { useCallback, useEffect, useState } from 'react'
import QrScanner from './QrScanner.jsx'
import { stampCodeFrom } from '../lib/qr.js'
import { refreshStampArt, useStampArt } from '../lib/stampArt.js'
import { addStamp, collectStamp, formatStampDate } from '../lib/stamps.js'
import './QrSheet.css'
import './MoveStamps.css'
import './StampSheet.css'
import './GetStamp.css'

export default function GetStamp({ onAdded, onClose }) {
  const stampArt = useStampArt() // #stamp art - drawings by date
  const [step, setStep] = useState({ kind: 'scan' }) // scan | checking | added | already | notsaved | invalid | error
  const [badCode, setBadCode] = useState(false) // camera saw a qr that isn't a truck stamp code
  const [typing, setTyping] = useState(false) // showing the "type the code" box instead of the camera
  const [typed, setTyped] = useState('')
  const [typedError, setTypedError] = useState(null)

  // escape closes it
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  // #get new stamp - send the code to supabase and save the stamp if it's good
  const redeem = useCallback(async (code) => {
    setStep({ kind: 'checking' })
    try {
      const stamp = await collectStamp(code)
      if (!stamp) return setStep({ kind: 'invalid' }) // wrong code or the truck is closed
      // #stamp art - make sure we have today's drawing before showing it (3 sec max if the signal is bad)
      await Promise.race([refreshStampArt(), new Promise((resolve) => setTimeout(resolve, 3000))])
      const { merged, added, saved } = addStamp(stamp)
      if (saved && added) onAdded(merged) // passport shows it right away
      setStep({ kind: !saved ? 'notsaved' : added ? 'added' : 'already', stamp })
    } catch {
      setStep({ kind: 'error' }) // no internet or supabase is down
    }
  }, [onAdded])

  // #get new stamp - runs for every qr the camera sees. true = it was a stamp code, stop the camera
  const handleCode = useCallback((text) => {
    const code = stampCodeFrom(text)
    if (!code) {
      setBadCode(true)
      return false
    }
    redeem(code)
    return true
  }, [redeem])

  // #get new stamp - "type the code instead" box
  const onSubmitTyped = (e) => {
    e.preventDefault()
    const code = stampCodeFrom(typed)
    if (!code) return setTypedError('Codes are 8 letters and numbers, like K7Q2M9XA.')
    setTypedError(null)
    redeem(code)
  }

  // back to the camera after a bad code
  const startOver = () => {
    setBadCode(false)
    setStep({ kind: 'scan' })
  }

  let body
  if (step.kind === 'scan') {
    body = typing ? (
      <form className="get-stamp__form" onSubmit={onSubmitTyped} noValidate>
        <label className="get-stamp__label" htmlFor="stamp-code">Code under the truck&apos;s QR</label>
        <input id="stamp-code" className="get-stamp__input" value={typed} maxLength={8} autoFocus
          autoCapitalize="characters" autoComplete="off" spellCheck={false} placeholder="K7Q2M9XA"
          onChange={(e) => setTyped(e.target.value)} />
        {typedError && <p className="get-stamp__error" role="alert">{typedError}</p>}
        <button type="submit" className="move__retry">Get stamp</button>
        <button type="button" className="get-stamp__switch" onClick={() => setTyping(false)}>Use the camera</button>
      </form>
    ) : (
      <>
        <QrScanner onCode={handleCode} hint={badCode
          ? 'That is not a stamp code. Scan the one the truck is showing.'
          : 'Point the camera at the QR code at the truck.'} />
        <button type="button" className="get-stamp__switch" onClick={() => setTyping(true)}>
          Type the code instead
        </button>
      </>
    )
  } else if (step.kind === 'checking') {
    body = <p className="qr-sheet__text" role="status">Checking the code...</p>
  } else {
    // #get new stamp - what happened
    const where = step.stamp ? `${step.stamp.city}, ${formatStampDate(step.stamp.date)}` : ''
    const results = {
      added: ['Stamp added', `${where}. Find it in your passport.`],
      already: ['Already stamped', `You already have the ${where} stamp.`],
      notsaved: ['Stamp not saved', 'This phone is not letting the app save. Turn off private browsing and try again.'],
      invalid: ['That code did not work', 'Stamps only work while the truck is open. Check the code at the truck and try again.'],
      error: ['Could not check the code', 'Check your internet connection and try again.'],
    }
    const [heading, message] = results[step.kind]
    const art = step.kind === 'added' ? stampArt[step.stamp.date] : null // #stamp art - show off the drawing
    const canRetry = step.kind === 'invalid' || step.kind === 'error'
    body = (
      <div className="move__result" role="status">
        <p className="move__result-heading">{heading}</p>
        {art && <img className="stamp-art-big" src={art.image} alt={`${art.name} stamp`} crossOrigin="anonymous"
          onError={(e) => { e.currentTarget.hidden = true }} width="560" height="560" />}
        <p className="qr-sheet__text">{message}</p>
        {canRetry && <button type="button" className="move__retry" onClick={startOver}>Try again</button>}
      </div>
    )
  }

  return (
    // tap outside to close
    <div className="qr-sheet" role="dialog" aria-modal="true" aria-labelledby="get-stamp-title" onClick={onClose}>
      <div className="qr-sheet__sheet" onClick={(e) => e.stopPropagation()}>
        <h2 id="get-stamp-title" className="qr-sheet__title">Get a new stamp</h2>
        {body}
        {/* done button */}
        <button type="button" className="qr-sheet__close" onClick={onClose}>Done</button>
      </div>
    </div>
  )
}
