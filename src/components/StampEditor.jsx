// #stamp art - owners add a day's stamp from the calendar. take or choose a picture, line it up
// in the circle, check how it looks, save. works for any day, even weeks ahead
import { useEffect, useRef, useState } from 'react'
import { denverDate, longDate } from '../lib/scheduleDays.js'
import { ARTIST_MAX, removeStampArt, saveStampArt } from '../lib/stampArt.js'
import { drawView, makeStamp, openStampPicture, stampFile } from '../lib/stampImage.js'
import './DayEditor.css'
import './StampSheet.css'
import './StampEditor.css'

// #stamp art - the photo with a circle over it. drag to move, slider to zoom
function CropCircle({ photo, view, onChange }) {
  const canvasRef = useRef(null)
  const drag = useRef(null) // where the finger was last

  useEffect(() => drawView(canvasRef.current, photo, view), [photo, view])

  const clamp = (value, max) => Math.max(0, Math.min(max, value))
  const onDown = (e) => {
    if (drag.current) return // second finger, ignore it
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY }
  }
  const onMove = (e) => {
    if (drag.current?.id !== e.pointerId) return
    // how many photo pixels one screen pixel is
    const k = Math.max(photo.width, photo.height) / view.zoom / e.currentTarget.clientWidth
    onChange({
      ...view,
      x: clamp(view.x - (e.clientX - drag.current.x) * k, photo.width),
      y: clamp(view.y - (e.clientY - drag.current.y) * k, photo.height),
    })
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY }
  }
  const onUp = (e) => {
    if (drag.current?.id === e.pointerId) drag.current = null
  }

  return (
    <>
      <div className="stamp-crop" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
        <canvas ref={canvasRef} width="560" height="560" role="img" aria-label="Your picture" />
      </div>
      <label className="day-sheet__field stamp-crop__zoom">
        Zoom
        <input type="range" min="1" max="4" step="0.05" value={view.zoom}
          onChange={(e) => onChange({ ...view, zoom: Number(e.target.value) })} />
      </label>
    </>
  )
}

export default function StampEditor({ date, art, onClose }) {
  const [step, setStep] = useState('start') // start | crop | preview
  const [picture, setPicture] = useState(null) // { canvas, seeThrough } from the file they picked
  const [view, setView] = useState(null) // crop position
  const [result, setResult] = useState(null) // finished stamp: { url, blob, paperFound }
  const [removePaper, setRemovePaper] = useState(true)
  const [artist, setArtist] = useState(art?.artist ?? '')
  const [confirmRemove, setConfirmRemove] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const uploaded = Boolean(art?.path) // false for the bear, that one is built into the app

  // escape closes it
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && !busy && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [busy, onClose])

  // free the preview picture when it's replaced or the popup closes
  const url = result?.url
  useEffect(() => () => {
    if (url) URL.revokeObjectURL(url)
  }, [url])

  // runs something slow, shows the error if it fails
  const run = async (work) => {
    setBusy(true)
    setError(null)
    try {
      await work()
    } catch (err) {
      setError(err.message)
    }
    setBusy(false)
  }

  // #stamp art - make the stamp and show it on passport paper
  const preview = async (source, where, withoutPaper) => {
    const { canvas, paperFound } = makeStamp({
      photo: source.canvas, seeThrough: source.seeThrough, view: where, removePaper: withoutPaper,
    })
    const blob = await stampFile(canvas)
    setResult({ url: URL.createObjectURL(blob), blob, paperFound })
    setRemovePaper(withoutPaper)
    setStep('preview')
  }

  const pickPicture = (e) => {
    const file = e.target.files?.[0]
    e.target.value = '' // reset so picking the same picture again still works
    if (!file) return
    run(async () => {
      const opened = await openStampPicture(file)
      const middle = { x: opened.canvas.width / 2, y: opened.canvas.height / 2, zoom: 1 }
      setPicture(opened)
      setView(middle)
      if (opened.seeThrough) await preview(opened, middle, true) // nothing to crop or clean
      else setStep('crop')
    })
  }

  // #stamp art - save the new picture, or just the artist if there isn't a new one
  const save = () => run(async () => {
    await saveStampArt({ date, blob: step === 'preview' ? result.blob : null, artist, oldPath: art?.path ?? null })
    onClose()
  })
  const remove = () => run(async () => {
    await removeStampArt({ date, path: art.path })
    onClose()
  })

  const artistField = (
    <label className="day-sheet__field">
      <span>Artist <span className="day-sheet__optional">(optional)</span></span>
      <input value={artist} onChange={(e) => setArtist(e.target.value)} maxLength={ARTIST_MAX} disabled={busy}
        placeholder="Shows as Art by ..." />
    </label>
  )
  const errorText = error && <p className="day-sheet__error" role="alert">{error}</p>
  const goBack = (to) => {
    setError(null)
    setStep(to)
  }

  let body
  if (step === 'start') {
    body = (
      <>
        {art && (
          <img className="stamp-art-big stamp-art-big--small" src={art.image} crossOrigin="anonymous"
            alt={`${art.name} stamp, saved for this day`} />
        )}
        <p className="day-sheet__hint">
          {art
            ? 'This day already has a stamp. Add a new picture to replace it.'
            : 'Draw it on plain, light paper and take the picture in even light. A PNG with a see-through background works too.'}
        </p>
        {/* labels instead of buttons so tapping them opens the camera / file picker */}
        <div className="stamp-pick">
          <label className={`day-sheet__primary${busy ? ' is-busy' : ''}`}>
            {busy ? 'Working...' : 'Take picture'}
            <input type="file" accept="image/*" capture="environment" onChange={pickPicture} disabled={busy} />
          </label>
          <label className={`day-sheet__secondary${busy ? ' is-busy' : ''}`}>
            Choose picture
            <input type="file" accept="image/*" onChange={pickPicture} disabled={busy} />
          </label>
        </div>
        {uploaded && artistField}
        {errorText}
        <div className={`day-sheet__actions${uploaded ? '' : ' stamp-actions--one'}`}>
          {uploaded && <button type="button" className="day-sheet__primary" onClick={save} disabled={busy}>Save artist</button>}
          <button type="button" className="day-sheet__secondary" onClick={onClose} disabled={busy}>Cancel</button>
        </div>
        {/* asks first so it doesn't get removed by accident */}
        {uploaded && (
          <button type="button" className="day-sheet__clear" disabled={busy}
            onClick={confirmRemove ? remove : () => setConfirmRemove(true)}>
            {confirmRemove ? 'Tap again to remove this stamp' : 'Remove this stamp'}
          </button>
        )}
      </>
    )
  } else if (step === 'crop') {
    body = (
      <>
        <p className="day-sheet__hint">Drag and zoom until the drawing fills the circle. Anything outside it is left out.</p>
        <CropCircle photo={picture.canvas} view={view} onChange={setView} />
        {errorText}
        <div className="day-sheet__actions">
          <button type="button" className="day-sheet__primary" disabled={busy}
            onClick={() => run(() => preview(picture, view, removePaper))}>
            {busy ? 'Working...' : 'Next'}
          </button>
          <button type="button" className="day-sheet__secondary" onClick={() => goBack('start')} disabled={busy}>Back</button>
        </div>
      </>
    )
  } else {
    body = (
      <>
        <img className="stamp-art-big stamp-art-big--small" src={result.url} alt="Preview of the stamp" />
        {!picture.seeThrough && (
          <label className="day-sheet__rest stamp-paper">
            <input type="checkbox" checked={removePaper} disabled={busy}
              onChange={(e) => {
                const on = e.target.checked
                run(() => preview(picture, view, on))
              }} />
            Remove the paper background
          </label>
        )}
        {removePaper && !result.paperFound && (
          <p className="day-sheet__hint">Could not tell the paper from the drawing, so the background was kept.</p>
        )}
        {artistField}
        {/* stamps people already have use the same art */}
        {date <= denverDate() && (
          <p className="day-sheet__hint">Anyone who already has this day&apos;s stamp will see the new picture too.</p>
        )}
        {errorText}
        <div className="day-sheet__actions">
          <button type="button" className="day-sheet__primary" onClick={save} disabled={busy}>{busy ? 'Working...' : 'Save stamp'}</button>
          <button type="button" className="day-sheet__secondary" disabled={busy}
            onClick={() => goBack(picture.seeThrough ? 'start' : 'crop')}>
            Back
          </button>
        </div>
      </>
    )
  }

  return (
    // tapping the dark background closes it, but not once they've picked a picture
    <div className="day-sheet" onClick={() => step === 'start' && !busy && onClose()}>
      <div className="day-sheet__panel" role="dialog" aria-modal="true" aria-labelledby="stamp-editor-title"
        onClick={(e) => e.stopPropagation()}>
        <h2 id="stamp-editor-title" className="day-sheet__title">Stamp for {longDate(date)}</h2>
        {body}
      </div>
    </div>
  )
}
