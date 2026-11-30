// #push notifications - "Notify me when we open". only works in the installed app (on purpose)
import { useEffect, useState } from 'react'
import { supabase } from './supabase.js'
import { isRunningInstalled } from './install.js'

// #security - public half of the push key pair, fine to be in the code.
// the private half is only saved in supabase (secret VAPID_PRIVATE_KEY), never in here
const PUBLIC_KEY = 'BEPgsKizN5wqRYeUOreRG8ZpiXxtYU_Gn1rplCMJ0QpqSKoSJGXbP1aRz78uUSjyzxSxmsgJLJdAMCEotUW89vI'

// the push api wants the key as bytes, not text
function keyToBytes(key) {
  const base64 = (key + '='.repeat((4 - (key.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/')
  return Uint8Array.from(atob(base64), (ch) => ch.charCodeAt(0))
}

// does this phone/browser have push at all
const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

// state is one of:
//   'checking'       - still looking
//   'needs-install'  - opened in a browser tab, has to add it to the home screen first
//   'unsupported'    - phone can't do push (old iphone, no service worker, etc)
//   'blocked'        - they said no before, has to be turned back on in phone settings
//   'off' / 'on'
export function usePushNotifications() {
  const [state, setState] = useState('checking')
  const [registration, setRegistration] = useState(null) // the service worker, needed to subscribe
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  // figure out where we're at when the screen loads
  useEffect(() => {
    let cancelled = false
    const done = (next) => { if (!cancelled) setState(next) }
    if (!isRunningInstalled()) { done('needs-install'); return undefined } // browser tab, no push here
    if (!pushSupported() || !supabase) { done('unsupported'); return undefined }
    navigator.serviceWorker.getRegistration().then(async (reg) => {
      if (!reg) return done('unsupported') // no service worker (like npm run dev)
      if (!cancelled) setRegistration(reg)
      if (Notification.permission === 'denied') return done('blocked')
      const sub = await reg.pushManager.getSubscription()
      done(sub ? 'on' : 'off')
    }).catch(() => done('unsupported'))
    return () => { cancelled = true }
  }, [])

  // "Notify me" tapped
  const turnOn = async () => {
    setError(null)
    // has to be the first thing after the tap or iphones ignore it
    const permission = await Notification.requestPermission()
    if (permission !== 'granted') {
      setState(permission === 'denied' ? 'blocked' : 'off')
      return
    }
    setBusy(true)
    let sub = null
    try {
      sub = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(PUBLIC_KEY) })
      const { error: saveError } = await supabase.rpc('save_push_subscription', { sub: sub.toJSON() })
      if (saveError) throw saveError
      setState('on')
    } catch {
      await sub?.unsubscribe().catch(() => {}) // don't leave the phone half signed up
      setError('Could not turn on notifications. Check your connection and try again.')
    }
    setBusy(false)
  }

  // "Notifications on" tapped, turn them off
  const turnOff = async () => {
    setError(null)
    setBusy(true)
    try {
      const sub = await registration.pushManager.getSubscription()
      if (sub) {
        const { error: removeError } = await supabase.rpc('remove_push_subscription', { ep: sub.endpoint })
        if (removeError) throw removeError
        await sub.unsubscribe()
      }
      setState('off')
    } catch {
      setError('Could not turn off notifications. Check your connection and try again.')
    }
    setBusy(false)
  }

  return { state, busy, error, turnOn, turnOff }
}

// #push notifications - owners: ask the edge function to send "we're open" to everyone.
// the sending happens in supabase, not here. if it fails the truck is still open, so ignore errors
export function sendOpenNotification() {
  supabase?.functions.invoke('notify-open').catch(() => {})
}
