// #calendar section - the 7 day list on the Calendar tab
import { useSchedule } from '../lib/schedule.js'
import { buildWeek, denverDate } from '../lib/scheduleDays.js'
import './WeekList.css'

export default function WeekList() {
  const { status, rows } = useSchedule()

  if (status === 'loading') return <p className="placeholder">Loading the schedule...</p>
  if (status === 'error') return <p className="placeholder">The schedule is not available right now. Please try again soon.</p>

  const week = buildWeek(rows, denverDate())
  return (
    <ol className="week">
      {week.map((day) => (
        <li key={day.date} className={`week__day week__day--${day.kind}`}>
          <span className="week__when">
            <strong className="week__label">{day.label}</strong>
            <span className="week__date">{day.dateText}</span>
          </span>
          {/* city, "Resting up", or nothing posted yet */}
          <span className="week__what">
            {day.kind === 'city' ? day.city : day.kind === 'resting' ? 'Resting up' : 'To be announced'}
          </span>
        </li>
      ))}
    </ol>
  )
}
