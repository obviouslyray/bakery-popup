// #calendar section - reads and saves the schedule table (one row per day: a city or "resting up")
import { useEffect, useState } from 'react'
import { supabase } from './supabase.js'
import { addDays, denverDate, gridRange } from './scheduleDays.js'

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

export const SPOT_MAX = 80

// #schedule editor - owners save one day. resting up wins, a city saves it, nothing at all clears the day.
// the spot is optional and can stay blank until it is permitted
export async function saveDay({ date, city, spot, resting }) {
  if (!supabase) throw new Error('Supabase is not set up')
  const name = (city ?? '').trim()
  const place = (spot ?? '').trim()
  if (name.length > CITY_MAX) throw new Error(`Keep the city to ${CITY_MAX} characters or fewer.`)
  if (place.length > SPOT_MAX) throw new Error(`Keep the spot to ${SPOT_MAX} characters or fewer.`)
  if (!resting && !name && place) throw new Error('Add the city for this spot too.')
  let error
  if (resting) ({ error } = await supabase.from('schedule').upsert({ date, city: null, spot: null, resting_up: true }, { onConflict: 'date' }))
  else if (name) ({ error } = await supabase.from('schedule').upsert({ date, city: name, spot: place || null, resting_up: false }, { onConflict: 'date' }))
  else ({ error } = await supabase.from('schedule').delete().eq('date', date))
  if (error) throw new Error('Could not save that day. Check your connection, or sign in again.')
  window.dispatchEvent(new Event('schedule-changed')) // lets the calendar and next stop reload right away
}

// #open truck - today's planned spot, so the open truck popup can start with it filled in (owners only)
export async function fetchTodaySpot() {
  if (!supabase) return ''
  const { data } = await supabase.from('schedule').select('spot').eq('date', denverDate()).limit(1)
  return data?.[0]?.spot ?? ''
}

// #open truck - whatever they typed when opening becomes today's spot, so the calendar shows
// where the truck really was once the day is over. only if today has a city (not resting up / empty)
export async function rememberTodaySpot(spot) {
  if (!supabase) return
  const { error } = await supabase.from('schedule')
    .update({ spot: spot.trim().slice(0, SPOT_MAX) })
    .eq('date', denverDate())
    .eq('resting_up', false)
  if (!error) window.dispatchEvent(new Event('schedule-changed'))
}

// shared loader: runs load() now, every 5 min, when the app comes back, and when the schedule changes.
// gives { status: 'loading' | 'ready' | 'error', rows }
function useLoader(load, key) {
  const [state, setState] = useState({ status: 'loading', rows: [], key })
  if (state.key !== key) setState({ status: 'loading', rows: [], key }) // switched months, start over

  useEffect(() => {
    let cancelled = false
    const run = () => {
      load()
        .then((rows) => !cancelled && setState({ status: 'ready', rows, key }))
        // if a refresh fails (bad signal) keep showing what is already on screen
        .catch(() => !cancelled && setState((prev) => (prev.status === 'ready' && prev.key === key ? prev : { status: 'error', rows: [], key })))
    }
    run()
    const refresh = () => { if (!document.hidden) run() } // skip while the app is in the background
    const timer = setInterval(refresh, 5 * 60 * 1000)
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('schedule-changed', run)
    return () => {
      cancelled = true
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('schedule-changed', run)
    }
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps

  return state
}

// #month calendar - customers: the 1st of this month through 6 days from now.
// the database hides spots for today and later (public_calendar function)
async function fetchCustomerMonth() {
  if (!supabase) throw new Error('Supabase is not set up')
  const { data, error } = await supabase.rpc('public_calendar')
  if (error) throw error
  return data
}
export const useCustomerMonth = () => useLoader(fetchCustomerMonth, 'customer')

// #month calendar - owners: everything the month grid shows (whole weeks), spots included
export function useOwnerMonth(month) {
  const { start: first, end: last } = gridRange(month)
  return useLoader(async () => {
    if (!supabase) throw new Error('Supabase is not set up')
    const { data, error } = await supabase.from('schedule').select('date, city, spot, resting_up')
      .gte('date', first).lte('date', last).order('date')
    if (error) throw error
    return data
  }, `owner-${first}`)
}

// the next 7 days (week list + next stop). gives { status, rows }
export const useSchedule = () => useLoader(fetchSchedule, 'week')
