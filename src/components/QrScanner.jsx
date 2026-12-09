// #qr scanner - camera inside the app that looks for a qr code. used by Move stamps (Get tab)
// and Get new stamp. scanning inside the app matters on iphone: the normal camera app opens
// links in safari, which keeps its own separate stamps
import { useEffect, useRef, useState } from 'react'
import './MoveStamps.css'

// onCode(text) gets every qr it sees. return true to stop the camera (code was good),
// false to keep looking. onCode should stay the same function between renders or the camera restarts.
// hint is the text shown while it's scanning
export default function QrScanner({ onCode, hint }) {
  const videoRef = useRef(null)
  const [status, setStatus] = useState('starting') // starting | scanning | denied | unsupported | error
  const [attempt, setAttempt] = useState(0) // bumped by "Try again" to restart the camera

  useEffect(() => {
    let stopped = false
    let stream = null
    let timer = null

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setStatus('unsupported')
        return
      }
      try {
        // the qr reader only loads when the camera actually opens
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
            if (code && onCode(code.data)) {
              stream.getTracks().forEach((t) => t.stop()) // good code, camera off
              return
            }
          }
          timer = setTimeout(look, 200)
        }
        look()
      } catch (err) {
        if (!stopped) setStatus(err?.name === 'NotAllowedError' ? 'denied' : 'error')
      }
    }

    start()
    // turn the camera off when this goes away (popup closed, tab switched, code worked)
    return () => {
      stopped = true
      clearTimeout(timer)
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [attempt, onCode])

  const retry = () => {
    setStatus('starting')
    setAttempt((n) => n + 1)
  }

  let message = hint
  if (status === 'starting') message = 'Starting the camera...'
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
