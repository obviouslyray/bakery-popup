// #daily special - "Today's special" line at the top of the Menu tab. owners can edit it here
import { useState } from 'react'
import { useAuth } from '../lib/auth.jsx'
import { SPECIAL_MAX, saveSpecial, useSpecial } from '../lib/special.js'
import './TodaysSpecial.css'

// #daily special - owner box: type the line, Save. saving it empty clears it
function SpecialEditor({ current, onSaved }) {
  const [draft, setDraft] = useState(current)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  const onSubmit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const saved = await saveSpecial(draft)
      setDraft(saved)
      await onSaved()
    } catch (err) {
      setError(err.message)
    }
    setBusy(false)
  }

  return (
    <form className="special__form" onSubmit={onSubmit}>
      <label className="special__field">
        Today's special
        <input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={SPECIAL_MAX}
          placeholder="Cardamom buns and maple lattes" />
      </label>
      <button type="submit" className="special__save" disabled={busy}>{busy ? 'Saving...' : 'Save'}</button>
      <p className="special__hint">{draft.length}/{SPECIAL_MAX} characters. Leave it empty to remove the special.</p>
      {error && <p className="special__error" role="alert">{error}</p>}
    </form>
  )
}

export default function TodaysSpecial() {
  const { isOwner } = useAuth()
  const { text, reload } = useSpecial()

  return (
    <div className="special">
      {/* customers: just the line, and nothing at all when there isn't one */}
      {text && (
        <p className="special__line">
          <span className="special__label">Today's special</span>
          {text}
        </p>
      )}
      {/* key makes the box start over with the saved text after a reload */}
      {isOwner && <SpecialEditor key={text} current={text} onSaved={reload} />}
    </div>
  )
}
