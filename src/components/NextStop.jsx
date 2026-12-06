// #next stop - on the closed home screen, shows the next scheduled stop
import { Link } from 'react-router-dom'
import { DEFAULT_CLOSE, useOpenShift } from '../lib/shifts.js'
import { useSchedule } from '../lib/schedule.js'
import { nextStop } from '../lib/scheduleDays.js'
import './NextStop.css'

export default function NextStop() {
  const { status } = useOpenShift()
  const { rows } = useSchedule()

  // only when we know it's closed (not while checking or if the status can't be confirmed)
  if (status !== 'closed') return null
  const stop = nextStop(rows, new Date(), DEFAULT_CLOSE)
  if (!stop) return null // nothing scheduled, show nothing instead of guessing

  return (
    <div className="next-stop">
      <p className="next-stop__text">
        <span className="next-stop__label">Next stop</span>
        {stop.label} &middot; {stop.city}
      </p>
      <Link to="/calendar" className="next-stop__link">See the full week</Link>
    </div>
  )
}
