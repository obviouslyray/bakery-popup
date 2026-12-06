// #home pic - home tab
import HomeScreen from '../components/HomeScreen.jsx'
import NextStop from '../components/NextStop.jsx'
import NotifyButton from '../components/NotifyButton.jsx'
import ShareButton from '../components/ShareButton.jsx'
import { useOpenShift } from '../lib/shifts.js'

export default function Home() {
  const { status } = useOpenShift() // 'open' / 'closed' / 'loading' / 'error' from the shifts table
  // hours are fixed so they're just hardcoded
  return (
    <HomeScreen status={status} hours="6–11">
      {/* #next stop - only while closed */}
      <NextStop />
      {/* #push notifications */}
      <NotifyButton />
      {/* #share - opens the phone's share menu */}
      <ShareButton />
    </HomeScreen>
  )
}
