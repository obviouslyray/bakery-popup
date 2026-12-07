// #menu section - long text gets cut off after a few lines with a blue "Show more" to open it up.
// short text (almost everything) looks the same as before, the button only shows up if it's actually cut off
import { useEffect, useRef, useState } from 'react'
import './ShowMoreText.css'

export default function ShowMoreText({ text, className = '', lines = 4 }) {
  const ref = useRef(null)
  const [open, setOpen] = useState(false)
  const [cutOff, setCutOff] = useState(false) // is the text taller than `lines` lines?

  // check if it's cut off, again whenever the box changes size (phone turned, text edited)
  useEffect(() => {
    const el = ref.current
    if (!el || open) return undefined
    const check = () => setCutOff(el.scrollHeight > el.clientHeight + 1)
    check()
    const watcher = new ResizeObserver(check)
    watcher.observe(el)
    return () => watcher.disconnect()
  }, [text, open, lines])

  return (
    <>
      <p ref={ref} className={`${className}${open ? '' : ' show-more--clamped'}`} style={{ '--show-more-lines': lines }}>
        {text}
      </p>
      {(cutOff || open) && (
        <button type="button" className="show-more__button" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? 'Show less' : 'Show more'}
        </button>
      )}
    </>
  )
}
