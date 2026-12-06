// #menu closed - customers see "Today's menu will appear when we open" while the truck is closed.
// owners always get the full menu so they can edit it. nothing changes while open, loading or if the
// status can't be checked, so a bad signal never hides the menu by mistake
import Menu from './Menu.jsx'
import { useAuth } from '../lib/auth.jsx'
import { useOpenShift } from '../lib/shifts.js'
import './MenuGate.css'

export default function MenuGate() {
  const { isOwner } = useAuth()
  const { status } = useOpenShift() // 'open' / 'closed' / 'loading' / 'error'

  if (status === 'closed' && !isOwner) {
    return (
      <section className="menu-closed">
        <h1>Menu</h1>
        <p className="menu-closed__sign">Sorry, we're closed!</p>
        <p className="menu-closed__text">Today's menu will appear when we open.</p>
      </section>
    )
  }
  return <Menu />
}
