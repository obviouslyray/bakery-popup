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
