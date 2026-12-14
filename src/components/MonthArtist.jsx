// #month artist - "This Month's Stamps By: ..." above the calendar. owners get an edit button
import { useEffect, useState } from 'react'
import { ARTIST_MAX, saveMonthArtist, useMonthArtist } from '../lib/monthArtist.js'
import { monthLabel, monthOf } from '../lib/scheduleDays.js'
import './DayEditor.css'
import './MonthArtist.css'

// #month artist - owners: popup to set the artist and where they're from
function ArtistEditor({ date, artist, onClose }) {
  const [name, setName] = useState(artist?.name ?? '')
  const [hometown, setHometown] = useState(artist?.hometown ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  // escape closes it
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && !busy && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [busy, onClose])

  const save = async (values) => {
    setBusy(true)
    setError(null)
    try {
      await saveMonthArtist({ date, ...values })
      onClose()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  const onSubmit = (e) => {
    e.preventDefault()
    if (!name.trim()) return setError("Add the artist's name.")
    save({ name, hometown })
  }

  return (
    // tapping the dark background closes it
    <div className="day-sheet" onClick={() => !busy && onClose()}>
      <form className="day-sheet__panel" role="dialog" aria-modal="true" aria-labelledby="artist-editor-title"
        onClick={(e) => e.stopPropagation()} onSubmit={onSubmit} noValidate>
        <h2 id="artist-editor-title" className="day-sheet__title">Stamp artist for {monthLabel(monthOf(date))}</h2>
        <label className="day-sheet__field">
          Artist
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={ARTIST_MAX} disabled={busy} />
        </label>
        <label className="day-sheet__field">
          <span>From <span className="day-sheet__optional">(optional)</span></span>
          <input value={hometown} onChange={(e) => setHometown(e.target.value)} maxLength={ARTIST_MAX} disabled={busy}
            placeholder="Colorado Springs" />
        </label>
        <p className="day-sheet__hint">Customers see this above the calendar once the month starts.</p>
        {error && <p className="day-sheet__error" role="alert">{error}</p>}
        <div className="day-sheet__actions">
          <button type="submit" className="day-sheet__primary" disabled={busy}>{busy ? 'Saving...' : 'Save'}</button>
          <button type="button" className="day-sheet__secondary" onClick={onClose} disabled={busy}>Cancel</button>
        </div>
        {/* only if there's something saved to clear */}
        {artist && (
          <button type="button" className="day-sheet__clear" disabled={busy} onClick={() => save({ name: '', hometown: '' })}>
            Clear this artist
          </button>
        )}
      </form>
    </div>
  )
}

// date = any day in the month that's showing. thisMonth is false when an owner is looking at another month
export default function MonthArtist({ date, thisMonth = true, owner = false }) {
  const artist = useMonthArtist(date)
  const [editing, setEditing] = useState(false)
  if (!artist && !owner) return null // nothing set, customers see nothing

  const month = monthLabel(monthOf(date)).split(' ')[0] // "January"
  return (
    <div className="month-artist">
      {artist && (
        <p className="month-artist__text">
          <span className="month-artist__label">{thisMonth ? "This Month's" : `${month}'s`} Stamps By:</span>{' '}
          <span className="month-artist__who">
            <strong>{artist.name}</strong>{artist.hometown && ` of ${artist.hometown}`}
          </span>
        </p>
      )}
      {owner && (
        <button type="button" className="month-artist__edit" onClick={() => setEditing(true)}
          aria-label={artist ? 'Edit the stamp artist' : undefined}>
          {artist ? 'Edit' : `Add ${thisMonth ? "this month's" : `${month}'s`} stamp artist`}
        </button>
      )}
      {editing && <ArtistEditor date={date} artist={artist} onClose={() => setEditing(false)} />}
    </div>
  )
}
