// #move stamps - one popup for moving stamps between phones.
// Send shows this phone's qr, Get scans the other phone's qr with the camera inside the app
// (scanning with the normal camera app opens the browser instead, which has its own storage on iphone)
import { useCallback, useEffect, useState } from 'react'
import QrScanner from './QrScanner.jsx'
import { stampDataFrom, useQrImage } from '../lib/qr.js'
import { decodeStamps, loadStamps, mergeStamps, saveStamps, transferUrl } from '../lib/stamps.js'
import './QrSheet.css'
import './MoveStamps.css'

export default function MoveStamps({ stamps, onImported, onClose }) {
  // a phone with no stamps is probably the new one, so start on Get
  const [tab, setTab] = useState(stamps.length > 0 ? 'send' : 'get')

  // escape closes it
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    // tap outside to close
    <div className="qr-sheet" role="dialog" aria-modal="true" aria-labelledby="move-title" onClick={onClose}>
      <div className="qr-sheet__sheet" onClick={(e) => e.stopPropagation()}>
        <h2 id="move-title" className="qr-sheet__title">Move stamps</h2>

        {/* send / get tabs */}
        <div className="move__tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'send'}
            className={`move__tab${tab === 'send' ? ' move__tab--on' : ''}`} onClick={() => setTab('send')}>
            Send
          </button>
          <button type="button" role="tab" aria-selected={tab === 'get'}
            className={`move__tab${tab === 'get' ? ' move__tab--on' : ''}`} onClick={() => setTab('get')}>
            Get
          </button>
        </div>

        {tab === 'send' ? <SendPanel stamps={stamps} /> : <GetPanel onImported={onImported} />}

        {/* done button */}
        <button type="button" className="qr-sheet__close" onClick={onClose}>Done</button>
      </div>
    </div>
  )
}

// #move stamps - qr with all of this phone's stamps in it
function SendPanel({ stamps }) {
  const qr = useQrImage(stamps.length > 0 ? transferUrl(stamps) : null)

  if (stamps.length === 0) return <p className="qr-sheet__text">There are no stamps to send yet.</p>

  return (
    <>
      <div className="qr-sheet__code">
        {qr.src && <img src={qr.src} alt={`QR code holding ${stamps.length} stamps`} />}
        {qr.failed && <p className="qr-sheet__text">Could not make the code. Please try again.</p>}
      </div>
      <p className="qr-sheet__text">
        On the other phone, open the app, tap Move stamps, choose Get, and point it at this code.
      </p>
    </>
  )
}

// #move stamps - camera that looks for a stamp qr and adds the stamps to this passport
function GetPanel({ onImported }) {
  const [badCode, setBadCode] = useState(false) // saw a qr that isn't a stamp code
  const [result, setResult] = useState(null) // { addedCount, saved } once a code worked

  // #move stamps - runs for every qr the camera sees. true = it was a move-stamps code, stop the camera
  const handleCode = useCallback((text) => {
    const incoming = decodeStamps(stampDataFrom(text))
    if (!incoming) {
      setBadCode(true)
      return false
    }
    const { merged, addedCount } = mergeStamps(loadStamps(), incoming)
    const saved = addedCount === 0 || saveStamps(merged)
    if (saved && addedCount > 0) onImported(merged)
    setResult({ addedCount, saved })
    return true
  }, [onImported])

  // a code worked, show what happened
  if (result) {
    let heading = 'Stamps moved'
    let message = `Added ${result.addedCount} ${result.addedCount === 1 ? 'stamp' : 'stamps'} to this passport.`
    if (!result.saved) {
      heading = 'Stamps not saved'
      message = 'This phone is not letting the app save. Turn off private browsing and try again.'
    } else if (result.addedCount === 0) {
      heading = 'Already here'
      message = 'Every stamp from that code is already in this passport.'
    }
    return (
      <div className="move__result" role="status">
        <p className="move__result-heading">{heading}</p>
        <p className="qr-sheet__text">{message}</p>
      </div>
    )
  }

  return (
    <QrScanner onCode={handleCode} hint={badCode
      ? 'That is not a Move stamps code. Scan the one under Send on the other phone.'
      : 'Point the camera at the code on the other phone.'} />
  )
}
