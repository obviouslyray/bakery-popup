// #share - "Share" button on the home screen, opens the phone's share menu
import { useState } from 'react'
import { DEFAULT_CLOSE, formatClock, useOpenShift } from '../lib/shifts.js'
import { SHARE_TITLE, shareApp, shareText } from '../lib/share.js'
import './ShareButton.css'

// little "send" arrow
const ShareIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 16V4M7 9l5-5 5 5" /><path d="M5 14v5h14v-5" />
  </svg>
)

export default function ShareButton() {
  const { status, shift } = useOpenShift() // same open/closed info the home page uses
  const [message, setMessage] = useState('')

  const onShare = async () => {
    const closeLabel = shift ? formatClock(shift.close_time || DEFAULT_CLOSE) : ''
    const result = await shareApp({
      title: SHARE_TITLE,
      text: shareText(status, shift?.spot_name, closeLabel),
      url: `${window.location.origin}${window.location.pathname}`, // the app's address, no owner pages
    })
    if (result === 'copied') setMessage('Link copied. Paste it into a message.')
    else if (result === 'failed') setMessage('Sharing is not available on this phone.')
    else setMessage('')
  }

  return (
    <div className="share">
      <button type="button" className="share__button" onClick={onShare}>
        <ShareIcon />
        Share
      </button>
      {/* role=status so screen readers hear it */}
      {message && <p className="share__hint" role="status">{message}</p>}
    </div>
  )
}
