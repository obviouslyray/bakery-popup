// #share - text + phone share menu for the Share button on the home screen.
// Only public information goes in: the spot name is already shown to customers while open,
// and coordinates are never included.

export const SHARE_TITLE = 'Crumb & Go Bakery & Coffee'

// status is 'open' | 'closed' | 'loading' | 'error'; closeLabel like "11 a.m."
export function shareText(status, spotName, closeLabel) {
  if (status !== 'open') return `Follow ${SHARE_TITLE} to see where the truck will be.`
  const where = spotName ? ` at ${spotName}` : ''
  const until = closeLabel ? ` until ${closeLabel}` : ''
  const sentence = `${SHARE_TITLE} is open${where}${until}`
  return sentence.endsWith('.') ? sentence : `${sentence}.` // "11 a.m." already ends in a period
}

// opens the phone's share menu. If the phone has none (like a desktop browser), copy the link.
// gives back 'shared' | 'cancelled' | 'copied' | 'failed'
export async function shareApp({ title, text, url }) {
  if (typeof navigator !== 'undefined' && navigator.share) {
    try {
      await navigator.share({ title, text, url })
      return 'shared'
    } catch (err) {
      if (err?.name === 'AbortError') return 'cancelled' // they closed the share menu
      // anything else, try copying below
    }
  }
  try {
    await navigator.clipboard.writeText(`${text} ${url}`)
    return 'copied'
  } catch {
    return 'failed'
  }
}
