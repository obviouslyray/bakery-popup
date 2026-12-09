// #get new stamp - page that opens when someone scans the truck's stamp qr with the normal camera app.
// on iphone that opens safari, which keeps its own stamps separate from the home screen app,
// so in a browser tab we just send them to the app. if it did open in the installed app, collect it here
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { isRunningInstalled } from '../lib/install.js'
import { stampCodeFrom } from '../lib/qr.js'
import { addStamp, collectStamp, formatStampDate } from '../lib/stamps.js'

export default function Stamp() {
  const [params] = useSearchParams() // the ?c= part of the link
  const [code] = useState(() => stampCodeFrom(params.get('c') ?? ''))
  const [installed] = useState(isRunningInstalled)
  const [result, setResult] = useState(null) // null while checking

  // #get new stamp - only collect inside the installed app
  useEffect(() => {
    if (!installed || !code) return
    let cancelled = false
    collectStamp(code)
      .then((stamp) => {
        if (cancelled) return
        if (!stamp) return setResult({ kind: 'invalid' })
        const { added, saved } = addStamp(stamp)
        setResult({ kind: !saved ? 'notsaved' : added ? 'added' : 'already', stamp })
      })
      .catch(() => !cancelled && setResult({ kind: 'error' }))
    return () => { cancelled = true }
  }, [installed, code])

  let heading
  let message
  if (!code) {
    heading = 'That code did not work'
    message = 'Scan the stamp code at the truck again.'
  } else if (!installed) {
    // browser tab - send them to the app
    heading = 'Open the app to get your stamp'
    message = `Open Crumb & Go from your home screen, go to Passport and tap Get new stamp. You can scan the code there or type ${code}.`
  } else if (!result) {
    heading = 'Getting your stamp...'
    message = ''
  } else {
    const where = result.stamp ? `${result.stamp.city}, ${formatStampDate(result.stamp.date)}` : ''
    const results = {
      added: ['Stamp added', `${where}. Find it in your passport.`],
      already: ['Already stamped', `You already have the ${where} stamp.`],
      notsaved: ['Stamp not saved', 'This phone is not letting the app save. Turn off private browsing and try again.'],
      invalid: ['That code did not work', 'Stamps only work while the truck is open.'],
      error: ['Could not check the code', 'Check your internet connection and try again.'],
    }
    ;[heading, message] = results[result.kind]
  }

  return (
    <section>
      <h1>{heading}</h1>
      {message && <p className="placeholder">{message}</p>}
      {/* in the browser the passport would be the wrong one, so send them to the install page instead */}
      {installed
        ? <Link to="/passport" replace className="button">Open my passport</Link>
        : <Link to="/install" replace className="button">Don&apos;t have the app yet?</Link>}
    </section>
  )
}
