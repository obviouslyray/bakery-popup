// #daily special - the "Today's special" line on the Menu tab (one row in daily_special)
import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase.js'

export const SPECIAL_MAX = 200 // same limit as the database

// what customers see, '' if there isn't one
export async function fetchSpecial() {
  if (!supabase) throw new Error('Supabase is not set up')
  const { data, error } = await supabase.from('daily_special').select('special').eq('id', 1).maybeSingle()
  if (error) throw error
  return data?.special ?? ''
}

// #security - owners only, the database refuses anyone else. an empty line clears the special
export async function saveSpecial(text) {
  const value = text.trim()
  if (value.length > SPECIAL_MAX) throw new Error(`Keep the special to ${SPECIAL_MAX} characters or fewer.`)
  const { data, error } = await supabase.from('daily_special').update({ special: value || null }).eq('id', 1).select('special')
  if (error || data.length === 0) throw new Error('Could not save. Check your connection, or sign in again.')
  return value
}

// screens call this. gives { text, reload }. if a refresh fails (bad signal) it keeps what's on screen
export function useSpecial() {
  const [text, setText] = useState('')
  const reload = useCallback(
    () => fetchSpecial().then(setText).catch(() => {}),
    [],
  )

  useEffect(() => {
    reload()
    const refresh = () => { if (!document.hidden) reload() }
    const timer = setInterval(refresh, 60 * 1000) // every 60 sec, same as the menu
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [reload])

  return { text, reload }
}
