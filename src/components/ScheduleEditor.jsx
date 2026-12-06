// #schedule editor - owners set the city (or "Resting up") for each of the next 7 days
import { useState } from 'react'
import { useAuth } from '../lib/auth.jsx'
import { CITY_MAX, saveSchedule, useSchedule } from '../lib/schedule.js'
import { buildWeek, denverDate } from '../lib/scheduleDays.js'
import './ScheduleEditor.css'

// the form starts from what is saved. key={...} below restarts it after a reload
function Form({ week }) {
  const [days, setDays] = useState(() => week.map((d) => ({ date: d.date, city: d.city, resting: d.kind === 'resting' })))
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null) // { ok, text }

  const change = (i, patch) => setDays(days.map((d, n) => (n === i ? { ...d, ...patch } : d)))

  const onSubmit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setMessage(null)
    try {
      await saveSchedule(days)
      setMessage({ ok: true, text: 'Schedule saved.' })
    } catch (err) {
      setMessage({ ok: false, text: err.message })
    }
    setBusy(false)
  }

  return (
    <form className="sched" onSubmit={onSubmit}>
      <h2 className="sched__title">Edit the 7-day schedule</h2>
      <p className="sched__hint">Type a city, or tick Resting up. Leave a day empty to clear it.</p>
      {week.map((d, i) => (
        <div key={d.date} className="sched__row">
          <span className="sched__day">{d.label}<small>{d.dateText}</small></span>
          <input className="sched__city" value={days[i].resting ? '' : days[i].city} disabled={days[i].resting || busy}
            onChange={(e) => change(i, { city: e.target.value })} maxLength={CITY_MAX}
            placeholder="City" aria-label={`City for ${d.label}, ${d.dateText}`} />
          <label className="sched__rest">
            <input type="checkbox" checked={days[i].resting} disabled={busy}
              onChange={(e) => change(i, { resting: e.target.checked })} />
            Resting up
          </label>
        </div>
      ))}
      <button type="submit" className="sched__save" disabled={busy}>{busy ? 'Saving...' : 'Save schedule'}</button>
      {message && <p className={message.ok ? 'sched__ok' : 'sched__error'} role="alert">{message.text}</p>}
    </form>
  )
}

export default function ScheduleEditor() {
  const { isOwner } = useAuth()
  const { status, rows } = useSchedule()
  if (!isOwner || status !== 'ready') return null
  const week = buildWeek(rows, denverDate())
  return <Form key={JSON.stringify(rows)} week={week} />
}
