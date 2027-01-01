import { BuildingsIcon, DoorIcon, GearSixIcon, HouseIcon, MoonIcon, PlusIcon, PrinterIcon, PushPinIcon, ReceiptIcon, SignOutIcon, SunIcon } from '@phosphor-icons/react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { api } from '../api'
import { ITEMS } from '../items'
import { useApp, useTheme } from '../state'
import Confirm from './Confirm'
import RecordDialog from './RecordDialog'

export function ThemeToggle({ className = '' }) {
  const { theme, toggle } = useTheme()
  const Icon = theme === 'dark' ? SunIcon : MoonIcon
  return (
    <button type="button" onClick={toggle} aria-label={theme === 'dark' ? 'Use the light theme' : 'Use the dark theme'} className={`grid size-11 place-items-center rounded-xl ${className}`}>
      <motion.span key={theme} initial={{ rotate: -90, scale: 0.4 }} animate={{ rotate: 0, scale: 1 }} transition={{ type: 'spring', bounce: 0.4 }}>
        <Icon size={22} weight="fill" />
      </motion.span>
    </button>
  )
}

export function Toast() {
  const { toast, setToast } = useApp()
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 4500)
    return () => clearTimeout(t)
  }, [toast, setToast])
  return (
    <div role="status" className="pointer-events-none fixed inset-x-4 top-4 z-50 grid justify-items-center">
      <AnimatePresence>
        {toast && (
          <motion.div key={toast.id} initial={{ opacity: 0, y: -24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -24 }} className={`max-w-md rounded-2xl px-5 py-3.5 text-[15px] font-medium shadow-lg ${toast.bad ? 'bg-alert text-white dark:text-night' : 'bg-night text-white dark:bg-sun dark:text-night'}`}>
            {toast.text}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

const side = ({ isActive }) =>
  `flex min-h-12 items-center gap-3 rounded-2xl px-4 font-medium transition-colors ${isActive ? 'bg-sun text-night font-semibold' : 'text-[#dcd8d1] hover:bg-coal-lift'}`

export default function Shell() {
  const { user, building, pins, signedOut, setDialog, setAsk } = useApp()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const committee = user.role === 'committee'
  useEffect(() => { window.scrollTo(0, 0); setAsk(null) }, [pathname, setAsk])

  const links = [
    ['/', 'Home', HouseIcon],
    committee ? ['/flats', 'Flats', BuildingsIcon] : ['/my-flat', 'My flat', DoorIcon],
    ['/expenses', 'Expenses', ReceiptIcon],
    ['/slips', 'Slips', PrinterIcon],
  ]
  const logout = () => setAsk({
    icon: SignOutIcon, what: 'log out', text: 'You will need a new code to log in again.', action: 'Yes, log out', keep: 'No, stay',
    run: async () => {
      await api('auth/logout', 'POST')
      navigate('/')
      signedOut()
    },
  })
  const main = committee ? { label: 'Record money', icon: PlusIcon, go: () => setDialog({ kind: 'payment' }) } : { label: 'Choose pins', icon: PushPinIcon, go: () => navigate('/pins') }
  const MainIcon = main.icon

  return (
    <div className="lg:grid lg:grid-cols-[248px_1fr]">
      <a href="#main" className="sr-only z-50 rounded-xl bg-sun p-3 text-night focus:not-sr-only focus:fixed focus:top-3 focus:left-3">Skip to content</a>

      {/* Desktop */}
      <aside className="on-coal sticky top-0 hidden h-dvh flex-col overflow-y-auto bg-night p-5 text-white lg:flex dark:bg-[#1d1b1a]">
        <Link to="/" className="mb-7 rounded-xl px-2 py-1">
          <span className="block text-lg leading-tight font-bold">{building.name}</span>
          <span className="text-sm text-coal-soft">{committee ? 'Committee' : user.flat ? `Flat ${user.flat}` : 'Flat owner'}</span>
        </Link>
        <nav aria-label="Main" className="grid gap-1">
          {links.map(([to, text, Icon]) => (
            <NavLink key={to} to={to} end={to === '/'} className={side}><Icon size={21} weight="fill" aria-hidden />{text}</NavLink>
          ))}
        </nav>
        <button type="button" onClick={main.go} className="mt-4 flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-coal-line font-semibold hover:bg-coal-lift">
          <MainIcon size={18} weight="bold" className="text-sun" />{main.label}
        </button>
        {pins.pins.length > 0 && (
          <div className="mt-7 border-t border-coal-line pt-5">
            <p className="mb-1 px-4 text-sm text-coal-soft">Pinned by you</p>
            {pins.pins.map(key => (
              <Link key={key} to={ITEMS[key].to} className="flex min-h-10 items-center gap-3 rounded-xl px-4 text-[15px] text-[#dcd8d1] hover:bg-coal-lift">
                <PushPinIcon size={16} weight="fill" className="text-sun" aria-hidden />{ITEMS[key].name}
              </Link>
            ))}
          </div>
        )}
        <div className="mt-auto flex items-center gap-1 pt-6">
          <ThemeToggle className="hover:bg-coal-lift" />
          {committee && <NavLink to="/settings" aria-label="Settings" className={({ isActive }) => `grid size-11 place-items-center rounded-xl ${isActive ? 'bg-sun text-night' : 'hover:bg-coal-lift'}`}><GearSixIcon size={22} weight="fill" /></NavLink>}
          <button type="button" onClick={logout} className="ml-auto flex min-h-11 items-center gap-2 rounded-xl px-3 text-[15px] hover:bg-coal-lift"><SignOutIcon size={19} weight="bold" />Log out</button>
        </div>
      </aside>

      <div className="min-w-0">
        {/* Phone and tablet */}
        <header className="flex items-center bg-field px-4 pt-3 pb-1 text-field-ink sm:px-6 lg:hidden">
          <div className="mr-auto min-w-0">
            <p className="truncate leading-tight font-bold">{building.name}</p>
            <p className="text-sm">{committee ? 'Committee' : user.flat ? `Flat ${user.flat}` : 'Flat owner'}</p>
          </div>
          <ThemeToggle />
          {committee && <Link to="/settings" aria-label="Settings" className="grid size-11 place-items-center rounded-xl"><GearSixIcon size={22} weight="fill" /></Link>}
          <button type="button" onClick={logout} aria-label="Log out" className="grid size-11 place-items-center rounded-xl"><SignOutIcon size={22} weight="bold" /></button>
        </header>

        <main id="main" className="mx-auto max-w-6xl px-4 pt-4 pb-32 sm:px-6 lg:px-8 lg:py-8">
          <motion.div key={pathname} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }} className="grid grid-cols-[minmax(0,1fr)] gap-6">
            <Outlet />
          </motion.div>
        </main>

        <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 drop-shadow-[0_-3px_10px_rgb(0_0_0/0.1)] lg:hidden">
          <div className="nav-notch grid grid-cols-[1fr_1fr_84px_1fr_1fr] rounded-t-[1.75rem] bg-card px-1 pt-2 pb-[max(.5rem,env(safe-area-inset-bottom))]">
            {links.map(([to, text, Icon], i) => (
              <NavLink key={to} to={to} end={to === '/'} style={{ gridColumn: i < 2 ? i + 1 : i + 2 }} className={({ isActive }) => `relative grid min-h-14 content-center justify-items-center gap-1 rounded-2xl text-xs font-medium ${isActive ? 'text-ink' : 'text-soft'}`}>
                {({ isActive }) => (
                  <>
                    {isActive && <motion.span layoutId="nav" className="absolute top-0.5 h-8 w-14 rounded-full bg-sun-soft" transition={{ type: 'spring', bounce: 0.2, duration: 0.45 }} />}
                    <Icon size={23} weight="fill" className="relative" aria-hidden />
                    {text}
                  </>
                )}
              </NavLink>
            ))}
          </div>
          <motion.button type="button" whileTap={{ scale: 0.9 }} onClick={main.go} aria-label={main.label} className="absolute -top-7 left-1/2 -ml-8 grid size-16 place-items-center rounded-full bg-sun text-night">
            <MainIcon size={26} weight={committee ? 'bold' : 'fill'} />
          </motion.button>
        </nav>
      </div>
      {committee && <RecordDialog />}
      <Confirm />
      <Toast />
    </div>
  )
}
