// #calendar section - calendar tab
import { useState } from 'react'
import DayEditor from '../components/DayEditor.jsx'
import DirectionsButton from '../components/DirectionsButton.jsx'
import MonthCalendar from '../components/MonthCalendar.jsx'
import WeekList from '../components/WeekList.jsx'
import { useAuth } from '../lib/auth.jsx'
import { useCustomerMonth, useOwnerMonth } from '../lib/schedule.js'
import { addDays, denverDate, fullPlace, longDate, monthLabel, monthOf, shiftMonth } from '../lib/scheduleDays.js'
import { DEFAULT_CLOSE, formatClock, shiftPhotoUrl, useOpenShift } from '../lib/shifts.js'
import './Calendar.css'

// #currently card - only shows while the truck is open. owner's photo + where to find us
function Currently({ shift }) {
  const photo = shiftPhotoUrl(shift.photo_path) // turn the storage path into a real url
  return (
    <section className="currently" aria-labelledby="currently-title">
      <h2 id="currently-title" className="currently__label">Currently</h2>
      {/* no photo = just skip the image */}
      {photo && <img className="currently__photo" src={photo} alt="The truck at today's spot" />}
      <div className="currently__body">
        {/* spot_name is the "where to find us" the owner typed */}
        <p className="currently__spot">{shift.spot_name || 'Open now'}</p>
        {/* #shift hours - close time the owner set when opening */}
        <p className="currently__hours">Open now until {formatClock(shift.close_time || DEFAULT_CLOSE)}</p>
        {/* #directions - Apple Maps on iPhone, Google Maps otherwise */}
        <DirectionsButton shift={shift} />
      </div>
    </section>
  )
}

// #month calendar - what one day says under the grid.
// past = full info (spot + city), next 7 days = city only (the database hides the spot anyway)
function dayText(row, past) {
  if (!row) return past ? 'No stop' : 'To be announced'
  if (row.resting_up) return 'Resting up'
  return past ? fullPlace(row) : row.city
}

// #month calendar - customers: this month only, no switching months
function CustomerMonth({ today }) {
  const { status, rows } = useCustomerMonth()
  const [selected, setSelected] = useState(today)
  if (status === 'loading') return <p className="placeholder">Loading the calendar...</p>
  if (status === 'error') return <p className="placeholder">The calendar is not available right now. Please try again soon.</p>

  const row = rows.find((r) => r.date === selected)
  const past = selected < today
  return (
    <>
      <h2 className="cal__month">{monthLabel(monthOf(today))}</h2>
      <MonthCalendar month={monthOf(today)} rows={rows} today={today} until={addDays(today, 6)}
        selected={selected} onSelect={setSelected} />
      {/* the tapped day */}
      <div className={`cal__day${past ? ' cal__day--past' : ''}`} aria-live="polite">
        <span className="cal__day-date">{selected === today ? 'Today' : longDate(selected)}</span>
        <span className="cal__day-what">{dayText(row, past)}</span>
      </div>
    </>
  )
}

// #month calendar / #schedule editor - owners: switch months with the tabs, tap any day to edit it
function OwnerMonth({ today }) {
  const thisMonth = monthOf(today)
  const [month, setMonth] = useState(thisMonth)
  const [editing, setEditing] = useState(null) // date being edited
  const { status, rows } = useOwnerMonth(month)
  // tabs: last month, this month, and the next 4
  const tabs = Array.from({ length: 6 }, (_, i) => shiftMonth(thisMonth, i - 1))
  const same = (a, b) => a.year === b.year && a.month === b.month

  return (
    <>
      <div className="cal__tabs" role="tablist" aria-label="Month">
        {tabs.map((m) => (
          <button key={`${m.year}-${m.month}`} type="button" role="tab" aria-selected={same(m, month)}
            className={`cal__tab${same(m, month) ? ' cal__tab--on' : ''}`} onClick={() => setMonth(m)}>
            {monthLabel(m, true)}
          </button>
        ))}
      </div>
      <h2 className="cal__month">{monthLabel(month)}</h2>
      {status === 'error' && <p className="placeholder">Could not load this month. Check your connection.</p>}
      <MonthCalendar month={month} rows={status === 'ready' ? rows : []} today={today} owner
        selected={editing} onSelect={setEditing} />
      <p className="cal__hint">Tap a day to set the city, the spot, or Resting up.</p>
      {editing && (
        <DayEditor key={editing} date={editing} row={rows.find((r) => r.date === editing)} onClose={() => setEditing(null)} />
      )}
    </>
  )
}

export default function Calendar() {
  const { status, shift } = useOpenShift() // same open/closed info the home page uses
  const { isOwner } = useAuth()
  const today = denverDate()
  return (
    <section>
      {/* #currently card - only when open */}
      {status === 'open' && shift && <Currently shift={shift} />}
      <h1>Calendar</h1>
      {isOwner ? <OwnerMonth today={today} /> : <CustomerMonth today={today} />}
      {/* #calendar section - the next 7 days, city or Resting up */}
      <h2 className="cal__week-title">Next 7 days</h2>
      <WeekList />
    </section>
  )
}
