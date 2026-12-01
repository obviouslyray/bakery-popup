// #directions - builds the maps link behind the "Get directions" button.
// iPhone opens Apple Maps, every other phone opens Google Maps. The destination is the
// location the owner saved when opening the truck, so it only exists while the truck is open.

// the saved spot as numbers, or null if there is no usable location
export function spotCoordinates(shift) {
  if (shift?.lat == null || shift?.lng == null) return null // Number(null) is 0, so check first
  const lat = Number(shift.lat)
  const lng = Number(shift.lng)
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null
  return { lat, lng }
}

// platform is 'ios' | 'android' | 'other' (see detectPlatform in install.js)
export function directionsUrl(platform, shift) {
  const spot = spotCoordinates(shift)
  if (!spot) return null
  const destination = `${spot.lat.toFixed(6)},${spot.lng.toFixed(6)}`
  return platform === 'ios'
    ? `https://maps.apple.com/?daddr=${destination}&dirflg=d`
    : `https://www.google.com/maps/dir/?api=1&destination=${destination}`
}
