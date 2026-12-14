// #month artist - who drew the stamps each month. shows above the calendar, and as the credit on
// stamps that don't have their own artist. owners edit it from the calendar (month_artists table)
import { useSyncExternalStore } from 'react'
import { supabase } from './supabase.js'

const CACHE_KEY = 'month-artists-v1' // last list we loaded, so it still shows with no internet
export const ARTIST_MAX = 60

// any date in the month -> the 1st, that's how the table stores it. "2026-12-15" -> "2026-12-01"
const firstOf = (date) => `${date.slice(0, 7)}-01`

// rows from the database -> { '2026-12-01': { name, hometown } }
const toArtists = (rows) => Object.fromEntries(rows.map((row) => [row.month, { name: row.name, hometown: row.hometown }]))

// the list saved on this phone from last time
function readCache() {
  try {
    const rows = JSON.parse(localStorage.getItem(CACHE_KEY))
    return Array.isArray(rows) ? toArtists(rows) : {}
  } catch {
    return {} // storage is blocked or messed up
  }
}

let snapshot = readCache() // every screen shares this copy
const listeners = new Set() // components that want updates
let request = 0 // counts requests so an old slow one can't overwrite a newer one

// #month artist - load the list again. if it fails we keep what we have.
// customers only get months up to this one (the database enforces it), owners get every month
async function refreshArtists() {
  if (!supabase) return
  const ticket = ++request
  try {
    const { data, error } = await supabase.from('month_artists').select('month, name, hometown')
    if (error || ticket !== request) return
    snapshot = toArtists(data)
    listeners.forEach((listener) => listener())
    localStorage.setItem(CACHE_KEY, JSON.stringify(data))
  } catch {
    // offline or storage is blocked, nothing to do
  }
}

// out here and not inside the hook so react doesn't re-subscribe every render
function subscribe(listener) {
  listeners.add(listener)
  refreshArtists() // check for changes whenever something that shows it opens
  return () => listeners.delete(listener)
}

const getSnapshot = () => snapshot

// #month artist - the artist for the month a date is in: { name, hometown }, or null if it isn't set
export function useMonthArtist(date) {
  return useSyncExternalStore(subscribe, getSnapshot)[firstOf(date)] ?? null
}

// #month artist - owners save the month's artist. no name = clear it
export async function saveMonthArtist({ date, name, hometown }) {
  if (!supabase) throw new Error('Supabase is not set up')
  const month = firstOf(date)
  const { error } = name.trim()
    ? await supabase.from('month_artists')
      .upsert({ month, name: name.trim(), hometown: hometown.trim() || null }, { onConflict: 'month' })
    : await supabase.from('month_artists').delete().eq('month', month)
  if (error) throw new Error('Could not save the artist. Check your connection, or sign in again.')
  await refreshArtists()
}
