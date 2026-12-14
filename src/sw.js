// #offline - service worker, this is what makes the app work offline + installable.
// vite-plugin-pwa builds it and swaps self.__WB_MANIFEST for the list of files to save
import { cleanupOutdatedCaches, precacheAndRoute, createHandlerBoundToURL } from 'workbox-precaching'
import { NavigationRoute, registerRoute } from 'workbox-routing'
import { CacheFirst } from 'workbox-strategies'
import { ExpirationPlugin } from 'workbox-expiration'
import { clientsClaim } from 'workbox-core'

// #app updates - new version takes over right away instead of waiting
self.skipWaiting()
clientsClaim()

cleanupOutdatedCaches() // delete old saved files from previous versions
precacheAndRoute(self.__WB_MANIFEST) // save all the app files on the phone

// any page load gets index.html, so the app still opens with no internet
registerRoute(new NavigationRoute(createHandlerBoundToURL('index.html')))

// #stamp art - keep the stamp pictures owners upload, so the passport works offline.
// every picture has its own file name, so a saved one never goes out of date
registerRoute(
  ({ url }) => url.pathname.includes('/storage/v1/object/public/stamp-art/'),
  new CacheFirst({ cacheName: 'stamp-art', plugins: [new ExpirationPlugin({ maxEntries: 100 })] }),
)

// TODO: save the truck photos from supabase too, something like
// registerRoute(
//   ({ url }) => url.pathname.includes('/storage/v1/object/public/'),
//   new CacheFirst({ cacheName: 'truck-images', plugins: [new ExpirationPlugin({ maxEntries: 30 })] }),
// )

// #push notifications - the edge function sends { title, body } and this shows it.
// phones (iphone especially) require every push to actually show something
self.addEventListener('push', (event) => {
  let data = {}
  try { data = event.data ? event.data.json() : {} } catch { /* not json, use the defaults */ }
  const title = data.title || 'Crumb & Go is open'
  event.waitUntil(self.registration.showNotification(title, {
    body: data.body || 'Come find us, we are open now.',
    icon: new URL('pwa-192x192.png', self.registration.scope).href,
    tag: 'truck-open', // a new one replaces the old one instead of stacking up
  }))
})

// tapping the notification opens the Calendar tab, where the "Currently" card shows where the
// truck is. If the app is already open it is brought to the front and moved to the Calendar.
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const calendar = new URL('#/calendar', self.registration.scope).href // HashRouter address
  event.waitUntil((async () => {
    const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    const existing = open.find((client) => client.url.startsWith(self.registration.scope))
    if (existing) {
      try {
        await existing.focus()
        await existing.navigate(calendar) // only the #/calendar part changes, so the app doesn't reload
        return undefined
      } catch { /* this window can't be moved (not controlled), open a new one below */ }
    }
    return self.clients.openWindow(calendar)
  })())
})
