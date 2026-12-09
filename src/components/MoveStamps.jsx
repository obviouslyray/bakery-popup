// #move stamps - one popup for moving stamps between phones.
// Send shows this phone's qr, Get scans the other phone's qr with the camera inside the app
// (scanning with the normal camera app opens the browser instead, which has its own storage on iphone)
import { useEffect, useRef, useState } from 'react'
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
  const videoRef = useRef(null)
  const [status, setStatus] = useState('starting') // starting | scanning | denied | unsupported | error
  const [badCode, setBadCode] = useState(false) // saw a qr that isn't a stamp code
  const [result, setResult] = useState(null) // { addedCount, saved } once a code worked
  const [attempt, setAttempt] = useState(0) // bumped by "Try again" to restart the camera

  useEffect(() => {
    if (result) return // done, camera stays off
    let stopped = false
    let stream = null
    let timer = null

    // returns true when the code was a stamp code
    const handleCode = (text) => {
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
    }

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setStatus('unsupported')
        return
      }
      try {
        // the qr reader only loads when someone actually opens Get
        const [{ default: jsQR }, media] = await Promise.all([
          import('jsqr'),
          navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }),
        ])
        stream = media
        if (stopped) {
          media.getTracks().forEach((t) => t.stop())
          return
        }
        const video = videoRef.current
        video.srcObject = media
        await video.play()
        if (stopped) return
        setStatus('scanning')

        // look at a frame about 5 times a second
        const canvas = document.createElement('canvas')
        const ctx = canvas.getContext('2d', { willReadFrequently: true })
        const look = () => {
          if (stopped) return
          if (video.videoWidth > 0) {
            const scale = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight)) // smaller = faster
            canvas.width = Math.round(video.videoWidth * scale)
            canvas.height = Math.round(video.videoHeight * scale)
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
            const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height)
            const code = jsQR(data, width, height, { inversionAttempts: 'dontInvert' })
            if (code && handleCode(code.data)) return
          }
          timer = setTimeout(look, 200)
        }
        look()
      } catch (err) {
        if (!stopped) setStatus(err?.name === 'NotAllowedError' ? 'denied' : 'error')
      }
    }

    start()
    // turn the camera off when the popup closes, the tab switches, or a code worked
    return () => {
      stopped = true
      clearTimeout(timer)
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [result, attempt, onImported])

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

  const retry = () => {
    setStatus('starting')
    setAttempt((n) => n + 1)
  }

  let message = 'Point the camera at the code on the other phone.'
  if (status === 'starting') message = 'Starting the camera...'
  if (badCode) message = 'That code is not a stamp code. Scan the one under Send on the other phone.'
  if (status === 'denied') message = 'Camera access is turned off. Allow the camera for this app in your phone settings, then try again.'
  if (status === 'unsupported') message = 'This phone cannot open the camera here.'
  if (status === 'error') message = 'Could not start the camera. Please try again.'
  const failed = status === 'denied' || status === 'error'

  return (
    <>
      {status !== 'unsupported' && (
        <div className="move__camera">
          <video ref={videoRef} playsInline muted aria-label="Camera view for scanning the code" />
          <span className="move__frame" aria-hidden="true" />
        </div>
      )}
      <p className="qr-sheet__text" role="status">{message}</p>
      {failed && <button type="button" className="move__retry" onClick={retry}>Try again</button>}
    </>
  )
}
