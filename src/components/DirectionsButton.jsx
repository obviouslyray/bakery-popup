// #directions - "Get directions" button on the Calendar's Currently card
import { detectPlatform } from '../lib/install.js'
import { directionsUrl } from '../lib/directions.js'
import './DirectionsButton.css'

export default function DirectionsButton({ shift }) {
  const url = directionsUrl(detectPlatform(), shift) // null when the owner didn't save a location
  if (!url) {
    return <p className="directions__hint">A map link is not available for today's spot.</p>
  }
  // opens in the maps app (Apple Maps on iPhone, Google Maps otherwise)
  return (
    <a className="directions__button" href={url} target="_blank" rel="noopener noreferrer">
      Get directions
    </a>
  )
}
