// #stamp art - stamps drawn by hand instead of the plain circle, one per day.
// the art is picked by the stamp's date, so Move stamps carries it to a new phone by itself.
// to add one: put a webp with a see-through background in src/assets/stamps and add a line here
import bear from '../assets/stamps/2026-12-15.webp'

// date -> art. artist is the name for the credit, null = no credit shown
const STAMP_ART = {
  '2026-12-15': { image: bear, name: 'Bear', artist: null },
}

// #stamp art - the art for a stamp, or null if that day uses the plain stamp
export function stampArt(stamp) {
  return STAMP_ART[stamp.date] ?? null
}
