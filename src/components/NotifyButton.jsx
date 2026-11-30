// #push notifications - "Notify me when we open" button on the home screen
import { Link } from 'react-router-dom'
import { usePushNotifications } from '../lib/push.js'
import './NotifyButton.css'

export default function NotifyButton() {
  const { state, busy, error, turnOn, turnOff } = usePushNotifications()

  if (state === 'checking' || state === 'unsupported') return null // nothing to offer

  // browser tab, push is only in the installed app
  if (state === 'needs-install') {
    return (
      <div className="notify">
        <Link to="/install" className="notify__install">Add Crumb &amp; Go to your Home Screen to get notified when we open</Link>
      </div>
    )
  }

  // they said no before, phones won't ask again
  if (state === 'blocked') {
    return (
      <div className="notify">
        <p className="notify__hint">Notifications are off for this app. Turn them on in your phone's settings.</p>
      </div>
    )
  }

  const on = state === 'on'
  return (
    <div className="notify">
      <button type="button" className={`notify__button${on ? ' notify__button--on' : ''}`}
        onClick={on ? turnOff : turnOn} disabled={busy} aria-pressed={on}>
        {busy ? 'One moment...' : on ? 'Notifications on' : 'Notify me when we open'}
      </button>
      {error && <p className="notify__hint" role="alert">{error}</p>}
    </div>
  )
}
