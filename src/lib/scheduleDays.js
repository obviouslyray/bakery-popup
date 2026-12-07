// #calendar section - date math for the 7 day schedule. no imports so it's easy to test.
// everything is in Colorado time, same as the schedule table's security rule.

const ZONE = 'America/Denver'

// today in Colorado as YYYY-MM-DD (en-CA formats it that way)
export function denverDate(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: ZONE }).format(now)
}

// minutes since midnight in Colorado, like 6:30 a.m. -> 390
export function denverMinutes(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: ZONE, hour: 'numeric', minute: 'numeric', hourCycle: 'h23' })
    .formatToParts(now)
  const get = (type) => Number(parts.find((p) => p.type === type)?.value ?? 0)
  return get('hour') * 60 + get('minute')
}

// "2026-12-05" + 2 -> "2026-12-07"
export function addDays(iso, count) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + count)).toISOString().slice(0, 10)
}

// dates are plain calendar days, so format them in UTC so the phone's time zone can't shift them
const format = (iso, options) => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', ...options }).format(new Date(`${iso}T00:00:00Z`))

// "Today", "Tomorrow", or the weekday
export function dayLabel(iso, today) {
  if (iso === today) return 'Today'
  if (iso === addDays(today, 1)) return 'Tomorrow'
  return format(iso, { weekday: 'long' })
}

// a row is a stop if it has a city and isn't marked resting up
const isStop = (row) => !row.resting_up && typeof row.city === 'string' && row.city.trim() !== ''

// the next 7 days starting today. days with no row yet are 'unknown'
export function buildWeek(rows, today) {
  const byDate = new Map((rows ?? []).map((row) => [row.date, row]))
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(today, i)
    const row = byDate.get(date)
    let kind = 'unknown'
    if (row?.resting_up) kind = 'resting'
    else if (row && isStop(row)) kind = 'city'
    return { date, label: dayLabel(date, today), dateText: format(date, { month: 'short', day: 'numeric' }), kind, city: kind === 'city' ? row.city.trim() : '' }
  })
}

// the next stop for the closed sign. today only counts if the truck hasn't finished for the day yet
// (closeTime like "11:00"). gives { date, city, label } or null
export function nextStop(rows, now = new Date(), closeTime = '11:00') {
  const today = denverDate(now)
  const [h, m] = closeTime.split(':').map(Number)
  const todayIsOver = denverMinutes(now) >= h * 60 + m
  const stop = (rows ?? [])
    .filter((row) => isStop(row) && row.date >= today && !(row.date === today && todayIsOver))
    .sort((a, b) => (a.date < b.date ? -1 : 1))[0]
  if (!stop) return null
  const label = dayLabel(stop.date, today)
  const text = label === 'Today' || label === 'Tomorrow' ? label : `${label}, ${format(stop.date, { month: 'short', day: 'numeric' })}`
  return { date: stop.date, city: stop.city.trim(), label: text }
}

// #month calendar - "2026-12-07" -> { year: 2026, month: 12 }
export function monthOf(iso) {
  const [year, month] = iso.split('-').map(Number)
  return { year, month }
}

// one month forward or back. { year: 2026, month: 12 } + 1 -> { year: 2027, month: 1 }
export function shiftMonth({ year, month }, count) {
  const d = new Date(Date.UTC(year, month - 1 + count, 1))
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1 }
}

// first and last day of a month as YYYY-MM-DD
export function monthRange({ year, month }) {
  const first = `${year}-${String(month).padStart(2, '0')}-01`
  const last = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10) // day 0 of next month = last day
  return { first, last }
}

// "December 2026", or "Dec" when short
export function monthLabel({ year, month }, short = false) {
  return format(monthRange({ year, month }).first, short ? { month: 'short' } : { month: 'long', year: 'numeric' })
}

// "Monday, Dec 8"
export function longDate(iso) {
  return format(iso, { weekday: 'long', month: 'short', day: 'numeric' })
}

// #month calendar - the month as weeks of 7 (sunday first). days from other months are null,
// except ones up to `until` after the month ends (so the next 7 days still fit at the end of a month)
export function monthGrid({ year, month }, until = null) {
  const { first, last } = monthRange({ year, month })
  const startPad = new Date(`${first}T00:00:00Z`).getUTCDay() // 0 = sunday
  let end = last
  if (until && until > last) end = until // spill into next month
  const cells = Array(startPad).fill(null)
  for (let d = first; d <= end; d = addDays(d, 1)) cells.push({ date: d, day: Number(d.slice(8)), inMonth: d <= last })
  while (cells.length % 7) cells.push(null) // finish the last week
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7))
}

// "Garden of the Gods, Colorado Springs", or just the city if there's no spot
export function fullPlace(row) {
  const city = (row?.city ?? '').trim()
  const spot = (row?.spot ?? '').trim()
  return [spot, city].filter(Boolean).join(', ')
}
