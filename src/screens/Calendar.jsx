// #calendar section - calendar tab. one screen, no scrolling: the month grid, tap a day to blow it up
import { useState } from 'react'
import DayCard from '../components/DayCard.jsx'
import DayEditor from '../components/DayEditor.jsx'
import MonthArtist from '../components/MonthArtist.jsx'
import MonthCalendar from '../components/MonthCalendar.jsx'
import { useAuth } from '../lib/auth.jsx'
import { useCustomerMonth, useOwnerMonth } from '../lib/schedule.js'
import { useStampArt } from '../lib/stampArt.js'
import { addDays, denverDate, monthLabel, monthOf, monthRange, shiftMonth } from '../lib/scheduleDays.js'
import { DEFAULT_CLOSE, formatClock, useOpenShift } from '../lib/shifts.js'
import './Calendar.css'

// #currently card - slim bar at the top while the truck is open. tapping it opens today's card
// (photo, spot, directions). it used to be a big card but that made the page scroll
function OpenBar({ shift, onOpen }) {
  return (
    <button type="button" className="open-bar" onClick={onOpen}>
      <span className="open-bar__dot" aria-hidden="true" />
      <span className="open-bar__text">
        <strong>Open now</strong>{shift.spot_name ? ` at ${shift.spot_name}` : ''} until {formatClock(shift.close_time || DEFAULT_CLOSE)}
      </span>
      <span className="open-bar__more">See details</span>
    </button>
  )
}

// #month calendar - customers: this month only (plus the days that fill out the weeks), no switching months
// #today box - "Today | Pueblo" (or Closed / Open now) under the grid
function TodayBox({ row, shift, onOpen }) {
  let what = 'To be announced'
  if (shift) what = shift.spot_name || 'Open now'
  else if (row?.resting_up) what = 'Closed'
  else if (row?.city) what = row.city.split(',')[0].trim() // city only, same as the grid
  return (
    <button type="button" className={`cal__day${shift ? ' cal__day--open' : ''}`} onClick={onOpen}>
      <span className="cal__day-date">Today</span>
      <span className="cal__day-what">{shift && <span className="cal__day-badge">Open now</span>}{what}</span>
    </button>
  )
}

function CustomerMonth({ today, shift }) {
  const { status, rows } = useCustomerMonth()
  const [selected, setSelected] = useState(null) // day that's blown up, if any
  const month = monthOf(today)

  return (
    <>
      {shift && <OpenBar shift={shift} onOpen={() => setSelected(today)} />}
      <h1 className="cal__title">{monthLabel(month)}</h1>
      <MonthArtist date={today} /> {/* #month artist */}
      {status === 'loading' && <p className="placeholder">Loading the calendar...</p>}
      {status === 'error' && <p className="placeholder">The calendar is not available right now. Please try again soon.</p>}
      {status === 'ready' && (
        <>
          <MonthCalendar month={month} rows={rows} today={today} until={addDays(today, 6)}
            selected={selected} onSelect={setSelected} />
          {/* #today box - quick look at today under the grid, tap it for the full card */}
          <TodayBox row={rows.find((r) => r.date === today)} shift={shift} onOpen={() => setSelected(today)} />
          <p className="cal__hint">Tap a day to see where we'll be.</p>
        </>
      )}
      {selected && (
        <DayCard date={selected} row={rows.find((r) => r.date === selected)} today={today}
          shift={selected === today ? shift : null} onClose={() => setSelected(null)} />
      )}
    </>
  )
}

// #month calendar / #schedule editor - owners: switch months with the tabs, tap any day to edit it
function OwnerMonth({ today }) {
  const thisMonth = monthOf(today)
  const [month, setMonth] = useState(thisMonth)
  const [editing, setEditing] = useState(null) // date being edited
  const { status, rows } = useOwnerMonth(month)
  const stampArt = useStampArt() // #stamp art - which days have a drawing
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
      <h1 className="cal__title">{monthLabel(month)}</h1>
      {/* #month artist - each month tab has its own */}
      <MonthArtist date={monthRange(month).first} thisMonth={same(month, thisMonth)} owner />
      {status === 'error' && <p className="placeholder">Could not load this month. Check your connection.</p>}
      <MonthCalendar month={month} rows={status === 'ready' ? rows : []} today={today} owner stampArt={stampArt}
        selected={editing} onSelect={setEditing} />
      <p className="cal__hint">Tap a day to edit it or add a stamp.</p>
      {editing && (
        <DayEditor key={editing} date={editing} row={rows.find((r) => r.date === editing)}
          art={stampArt[editing]} onClose={() => setEditing(null)} />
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
      {isOwner ? <OwnerMonth today={today} /> : <CustomerMonth today={today} shift={status === 'open' ? shift : null} />}
    </section>
  )
}
