// #month calendar - the month grid on the Calendar tab. same grid for customers and owners,
// owners just get every day tappable and see which days still need a spot
import { addDays, longDate, monthGrid } from '../lib/scheduleDays.js'
import './MonthCalendar.css'

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']

// "Colorado Springs, CTU Campus" -> "Colorado Springs" (just the part before a comma)
const shortCity = (city) => (city ?? '').split(',')[0].trim()

// what kind of day it is, for the label under the number
function kindOf(row) {
  if (!row) return 'none'
  if (row.resting_up) return 'resting'
  return row.city ? 'stop' : 'none'
}

export default function MonthCalendar({ month, rows, today, owner = false, until = null, stampArt = {}, selected, onSelect }) {
  const byDate = new Map((rows ?? []).map((row) => [row.date, row]))
  const weekEnd = addDays(today, 6) // last of the next 7 days

  return (
    <div className="month" role="grid" aria-label="Month calendar">
      {/* S M T W T F S */}
      <div className="month__row month__row--head" role="row">
        {WEEKDAYS.map((d, i) => <span key={i} className="month__weekday" role="columnheader">{d}</span>)}
      </div>
      {monthGrid(month, until).map((week, w) => (
        <div key={w} className="month__row" role="row">
          {week.map((cell, i) => {
            const row = byDate.get(cell.date)
            const when = cell.date < today ? 'past' : cell.date <= weekEnd ? 'week' : 'later'
            // customers can't see anything past the next 7 days, so those days aren't buttons
            const hidden = !owner && when === 'later'
            const kind = hidden ? 'none' : kindOf(row)
            const needsSpot = owner && kind === 'stop' && !row.spot && cell.date >= today // owners: spot not set yet
            const classes = [
              'month__cell', `month__cell--${when}`, `month__cell--${kind}`,
              cell.date === today && 'month__cell--today',
              cell.date === selected && 'month__cell--selected',
              !cell.inMonth && 'month__cell--spill', // days from the month before/after that fill out the weeks
            ].filter(Boolean).join(' ')
            if (hidden) return <span key={i} className={classes} role="gridcell">{cell.day}</span>
            return (
              <button key={i} type="button" className={classes} role="gridcell" onClick={() => onSelect(cell.date)}
                aria-pressed={cell.date === selected} aria-label={`${longDate(cell.date)}${stampArt[cell.date] ? ', has a stamp' : ''}`}>
                {/* #stamp art - owners: gold dot = this day has its own stamp */}
                {stampArt[cell.date] && <span className="month__stamp" aria-hidden="true" />}
                {cell.day}
                {/* small city name under the date (or "Closed"). long names get cut off, tapping shows it all */}
                {kind !== 'none' && (
                  <span className={`month__city${needsSpot ? ' month__city--no-spot' : ''}`} aria-hidden="true">
                    {kind === 'resting' ? 'Closed' : shortCity(row.city)}
                  </span>
                )}
              </button>
            )
          })}
        </div>
      ))}
      {/* owners: what the dotted underline means */}
      {owner && <p className="month__legend"><span className="month__city month__city--no-spot">City</span> = spot not set yet, <span className="month__stamp month__stamp--legend" /> = has a stamp</p>}
    </div>
  )
}
