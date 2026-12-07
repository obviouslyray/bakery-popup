// #month calendar - the month grid on the Calendar tab. same grid for customers and owners,
// owners just get every day tappable and see which days still need a spot
import { addDays, longDate, monthGrid } from '../lib/scheduleDays.js'
import './MonthCalendar.css'

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']

// what kind of day it is, for the little marker under the number
function kindOf(row) {
  if (!row) return 'none'
  if (row.resting_up) return 'resting'
  return row.city ? 'stop' : 'none'
}

export default function MonthCalendar({ month, rows, today, owner = false, until = null, selected, onSelect }) {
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
            if (!cell) return <span key={i} className="month__cell month__cell--blank" role="gridcell" />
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
              !cell.inMonth && 'month__cell--spill', // first days of next month
            ].filter(Boolean).join(' ')
            if (hidden) return <span key={i} className={classes} role="gridcell">{cell.day}</span>
            return (
              <button key={i} type="button" className={classes} role="gridcell" onClick={() => onSelect(cell.date)}
                aria-pressed={cell.date === selected} aria-label={longDate(cell.date)}>
                {cell.day}
                <span className={`month__mark${needsSpot ? ' month__mark--open' : ''}`} aria-hidden="true" />
              </button>
            )
          })}
        </div>
      ))}
      {/* what the markers mean */}
      <p className="month__legend">
        <span><span className="month__mark month__mark--stop" /> Stop</span>
        <span><span className="month__mark month__mark--resting" /> Resting up</span>
        {owner && <span><span className="month__mark month__mark--stop month__mark--open" /> Spot not set</span>}
      </p>
    </div>
  )
}
