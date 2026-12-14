// #stamp art - stamps drawn by hand instead of the plain circle, one per day.
// the art is picked by the stamp's date, so Move stamps carries it to a new phone by itself.
// owners add art from the calendar (StampEditor), it's saved in the stamp_art table
import { useSyncExternalStore } from 'react'
import { supabase } from './supabase.js'
import bear from '../assets/stamps/2026-12-15.webp'

const BUCKET = 'stamp-art' // storage bucket for the pictures
const CACHE_KEY = 'stamp-art-v1' // last list we loaded, so art still shows with no internet
export const ARTIST_MAX = 60

// art that comes with the app. uploading art for the same day replaces it
const BUILT_IN = {
  '2026-12-15': { image: bear, name: 'Bear', artist: null, path: null },
}

// rows from the database -> { date: { image, name, artist, path } }
function toArt(rows) {
  const art = { ...BUILT_IN }
  for (const row of rows) {
    const image = supabase.storage.from(BUCKET).getPublicUrl(row.photo_path).data.publicUrl
    art[row.date] = { image, name: 'Hand-drawn', artist: row.artist, path: row.photo_path }
  }
  return art
}

// the list saved on this phone from last time
function readCache() {
  try {
    const rows = JSON.parse(localStorage.getItem(CACHE_KEY))
    return Array.isArray(rows) && supabase ? toArt(rows) : BUILT_IN
  } catch {
    return BUILT_IN // storage is blocked or messed up
  }
}

let snapshot = readCache() // every screen shares this copy
const listeners = new Set() // components that want updates
let request = 0 // counts requests so an old slow one can't overwrite a newer one

// #stamp art - load the list again. if it fails we keep what we have.
// customers only get days up to today (the database enforces it), owners get every day
export async function refreshStampArt() {
  if (!supabase) return
  const ticket = ++request
  try {
    const { data, error } = await supabase.from('stamp_art').select('date, photo_path, artist')
    if (error || ticket !== request) return
    snapshot = toArt(data)
    listeners.forEach((listener) => listener())
    localStorage.setItem(CACHE_KEY, JSON.stringify(data))
  } catch {
    // offline or storage is blocked, nothing to do
  }
}

// out here and not inside the hook so react doesn't re-subscribe every render
function subscribe(listener) {
  listeners.add(listener)
  refreshStampArt() // check for new art whenever something that shows it opens
  return () => listeners.delete(listener)
}

const getSnapshot = () => snapshot

// #stamp art - art by date, like art['2026-12-15']. days that aren't in there use the plain stamp
export function useStampArt() {
  return useSyncExternalStore(subscribe, getSnapshot)
}

// deletes a picture from storage. if it fails there's just a leftover file, nothing shows it
const removeFile = async (path) => {
  if (path) await supabase.storage.from(BUCKET).remove([path]).catch(() => {})
}

// #stamp art - owners save a day's art. no blob = keep the picture and only change the artist
export async function saveStampArt({ date, blob, artist, oldPath }) {
  if (!supabase) throw new Error('Supabase is not set up')
  let path = oldPath
  if (blob) {
    path = `${crypto.randomUUID()}.${blob.type === 'image/webp' ? 'webp' : 'png'}` // random so nobody can guess it
    const { error } = await supabase.storage.from(BUCKET)
      .upload(path, blob, { contentType: blob.type, cacheControl: '31536000' })
    if (error) throw new Error('Could not upload the stamp. Check your connection, or sign in again.')
  }
  const { error } = await supabase.from('stamp_art')
    .upsert({ date, photo_path: path, artist: artist.trim() || null }, { onConflict: 'date' })
  if (error) {
    if (blob) await removeFile(path) // didn't save, don't leave it in storage
    throw new Error('Could not save the stamp. Check your connection, or sign in again.')
  }
  if (blob) await removeFile(oldPath) // replaced, delete the old one
  await refreshStampArt()
}

// #stamp art - owners take a day's art off, that day goes back to the plain stamp
export async function removeStampArt({ date, path }) {
  if (!supabase) throw new Error('Supabase is not set up')
  const { error } = await supabase.from('stamp_art').delete().eq('date', date)
  if (error) throw new Error('Could not remove the stamp. Check your connection, or sign in again.')
  await removeFile(path)
  await refreshStampArt()
}
