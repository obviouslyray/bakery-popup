// #push notifications - supabase edge function "notify-open". sends "we're open" to every phone
// that tapped Notify me. the app calls this right after an owner opens the truck.
// pushing to github does NOT deploy this, it gets pasted into supabase > edge functions
// #security - needs the secret VAPID_PRIVATE_KEY set in supabase. never put that key in here
import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

// public half of the push key pair (same one that's in src/lib/push.js)
const PUBLIC_KEY = 'BEPgsKizN5wqRYeUOreRG8ZpiXxtYU_Gn1rplCMJ0QpqSKoSJGXbP1aRz78uUSjyzxSxmsgJLJdAMCEotUW89vI'
const SITE = 'https://obviouslyray.github.io/bakery-popup/' // push services want a contact link

// lets the app call this from the browser
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}
// sends a json answer back to the app with a status code
const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

// #shift hours - "10:30:00" -> "10:30 a.m.", "11:00:00" -> "11 a.m."
function clock(time: string) {
  const [h, m] = time.split(':').map(Number)
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'a.m.' : 'p.m.'}`
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors }) // browser checking first

  const url = Deno.env.get('SUPABASE_URL')!
  const privateKey = Deno.env.get('VAPID_PRIVATE_KEY')
  if (!privateKey) return reply(500, { error: 'VAPID_PRIVATE_KEY secret is not set' })

  // #security - only a signed in owner can send (sign ups are off, so signed in = owner)
  const token = (req.headers.get('Authorization') ?? '').replace('Bearer ', '')
  const caller = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!)
  const { data: who } = await caller.auth.getUser(token)
  if (!who?.user) return reply(401, { error: 'owners only' })

  // service role = full access, only used in here on the server
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

  // mark the open shift as notified. if it was already marked (like both owners tapping open)
  // nothing comes back and we stop, so people only get one notification per shift
  const { data: shifts, error: shiftError } = await admin
    .from('shifts')
    .update({ notified_at: new Date().toISOString() })
    .eq('is_open', true)
    .is('notified_at', null)
    .select('spot_name, close_time')
  if (shiftError) return reply(500, { error: 'could not read the shift' })
  if (!shifts?.length) return reply(200, { sent: 0, note: 'no open shift, or it was already sent' })

  const spot = shifts[0].spot_name
  const until = clock(shifts[0].close_time ?? '11:00') // #shift hours - close time the owner picked
  const payload = JSON.stringify({
    title: 'Crumb & Go is open',
    body: spot ? `Find us at ${spot} until ${until}.` : `Come find us, we are open until ${until}.`,
  })

  const { data: subs, error: subError } = await admin.from('push_subscriptions').select('id, subscription')
  if (subError) return reply(500, { error: 'could not read subscriptions' })

  webpush.setVapidDetails(SITE, PUBLIC_KEY, privateKey)

  // send to everyone at once. ttl = phones that are off give up on it after 5 hours
  const results = await Promise.allSettled((subs ?? []).map((row) =>
    webpush.sendNotification(row.subscription, payload, { TTL: 5 * 60 * 60, urgency: 'high' })))

  // 404/410 means that phone unsubscribed or deleted the app, so clean those rows out
  const gone = (subs ?? [])
    .filter((_, i) => {
      const r = results[i]
      return r.status === 'rejected' && [404, 410].includes(r.reason?.statusCode)
    })
    .map((row) => row.id)
  if (gone.length) await admin.from('push_subscriptions').delete().in('id', gone)

  const sent = results.filter((r) => r.status === 'fulfilled').length
  return reply(200, { sent, failed: results.length - sent, removed: gone.length })
})
