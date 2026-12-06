// #calendar section - reads and saves the schedule table (one row per day: a city or "resting up")
import { useEffect, useState } from 'react'
import { supabase } from './supabase.js'
import { addDays, denverDate } from './scheduleDays.js'

export const CITY_MAX = 60

// #security - customers can only read today through the next 6 days, the database enforces that.
// we ask for the same range so owners (who can read everything) see the same 7 days
export async function fetchSchedule() {
  if (!supabase) throw new Error('Supabase is not set up')
  const today = denverDate()
  const { data, error } = await supabase
    .from('schedule')
    .select('date, city, resting_up')
    .gte('date', today)
    .lte('date', addDays(today, 6))
    .order('date')
  if (error) throw error
  return data
}

// #schedule editor - owners only, the database refuses anyone else.
// days is [{ date, city, resting }]. resting wins, a city saves it, and an empty day clears the row
export async function saveSchedule(days) {
  if (!supabase) throw new Error('Supabase is not set up')
  const keep = []
  const clear = []
  for (const { date, city, resting } of days) {
    const name = (city ?? '').trim()
    if (name.length > CITY_MAX) throw new Error(`Keep each city to ${CITY_MAX} characters or fewer.`)
    if (resting) keep.push({ date, city: null, resting_up: true })
    else if (name) keep.push({ date, city: name, resting_up: false })
    else clear.push(date)
  }
  if (keep.length > 0) {
    const { error } = await supabase.from('schedule').upsert(keep, { onConflict: 'date' })
    if (error) throw new Error('Could not save the schedule. Check your connection, or sign in again.')
  }
  if (clear.length > 0) {
    const { error } = await supabase.from('schedule').delete().in('date', clear)
    if (error) throw new Error('Could not clear a day. Check your connection, or sign in again.')
  }
  window.dispatchEvent(new Event('schedule-changed')) // lets the week list and next stop reload right away
}

// screens call this. gives { status: 'loading' | 'ready' | 'error', rows }
export function useSchedule() {
  const [state, setState] = useState({ status: 'loading', rows: [] })

  useEffect(() => {
    let cancelled = false
    const load = () => {
      fetchSchedule()
        .then((rows) => !cancelled && setState({ status: 'ready', rows }))
        // if a refresh fails (bad signal) keep showing what's already on screen
        .catch(() => !cancelled && setState((prev) => (prev.status === 'ready' ? prev : { status: 'error', rows: [] })))
    }
    load()
    const refresh = () => { if (!document.hidden) load() } // skip while the app is in the background
    const timer = setInterval(refresh, 5 * 60 * 1000) // every 5 min
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('schedule-changed', load)
    return () => {
      cancelled = true
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('schedule-changed', load)
    }
  }, [])

  return state
}
