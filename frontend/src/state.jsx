import { PushPinSlashIcon } from '@phosphor-icons/react'
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { flushSync } from 'react-dom'
import { api } from './api'
import { ITEMS } from './items'

const AppContext = createContext(null)
export const useApp = () => useContext(AppContext)

export function AppProvider({ children }) {
  const [session, setSession] = useState(undefined)
  const [failed, setFailed] = useState('')
  const [version, setVersion] = useState(0)
  const [pins, setPins] = useState({ pins: [], available: [] })
  const [toast, setToast] = useState(null)
  const [month, setMonth] = useState(null)
  const [dialog, setDialog] = useState(null)
  const [ask, setAsk] = useState(null)

  const say = useCallback((text, bad = false) => setToast({ text, bad, id: Date.now() }), [])
  const refresh = useCallback(() => setVersion(v => v + 1), [])
  const signedOut = useCallback(() => {
    setSession(s => ({ ...s, user: null }))
    setPins({ pins: [], available: [] })
    setMonth(null)
    setDialog(null)
    setAsk(null)
  }, [])

  // A sleeping server takes about a minute to wake, so keep trying for two.
  const [attempt, setAttempt] = useState(0)
  const load = useCallback(() => setAttempt(n => n + 1), [])
  useEffect(() => {
    let timer
    let current = true
    const until = Date.now() + 120_000
    const ask = () =>
      api('session').then(
        s => current && setSession(s),
        e => {
          if (!current) return
          if (Date.now() < until) timer = setTimeout(ask, 4000)
          else setFailed(e.message)
        },
      )
    setFailed('')
    ask()
    return () => { current = false; clearTimeout(timer) }
  }, [attempt])

  const user = session?.user
  useEffect(() => {
    if (user) api('pins').then(setPins, e => say(e.message, true))
  }, [user, version, say])

  const savePins = useCallback(
    async next => {
      const before = pins
      setPins({ ...pins, pins: next })
      try {
        setPins(await api('pins', 'PUT', { pins: next }))
      } catch (e) {
        setPins(before)
        say(e.message, true)
      }
    },
    [pins, say],
  )

  const unpin = useCallback(
    key => setAsk({
      icon: PushPinSlashIcon, what: `unpin ${ITEMS[key].name}`, text: 'It will leave your home page. You can pin it again at any time.', action: 'Yes, unpin', done: 'Unpinned from your home page',
      run: async () => setPins(await api('pins', 'PUT', { pins: pins.pins.filter(k => k !== key) })),
    }),
    [pins],
  )

  const value = useMemo(
    () => ({ session, setSession, user, building: session?.building, failed, load, version, refresh, signedOut, pins, setPins, savePins, unpin, toast, setToast, say, month, setMonth, dialog, setDialog, ask, setAsk }),
    [session, user, failed, load, version, refresh, signedOut, pins, savePins, unpin, toast, say, month, dialog, ask],
  )
  return <AppContext value={value}>{children}</AppContext>
}

// Read from the server. The old answer stays on screen while a new one loads.
export function useGet(path) {
  const { version, signedOut } = useApp()
  const [state, setState] = useState({ data: null, error: '' })
  useEffect(() => {
    if (!path) return
    let current = true
    api(path).then(
      data => current && setState({ data, error: '' }),
      e => {
        if (!current) return
        if (e.status === 401) signedOut()
        else setState({ data: null, error: e.message })
      },
    )
    return () => { current = false }
  }, [path, version, signedOut])
  return state
}

const ThemeContext = createContext(null)
export const useTheme = () => useContext(ThemeContext)

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => (document.documentElement.classList.contains('dark') ? 'dark' : 'light'))
  const toggle = useCallback(event => {
    const next = document.documentElement.classList.contains('dark') ? 'light' : 'dark'
    const root = document.documentElement
    const apply = () => {
      root.classList.toggle('dark', next === 'dark')
      flushSync(() => setTheme(next))
    }
    try { localStorage.setItem('theme', next) } catch { /* the choice just isn't remembered */ }
    if (!document.startViewTransition) return apply()
    const box = event.currentTarget.getBoundingClientRect()
    const x = box.left + box.width / 2
    const y = box.top + box.height / 2
    root.style.setProperty('--x', `${x}px`)
    root.style.setProperty('--y', `${y}px`)
    root.style.setProperty('--r', `${Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))}px`)
    root.classList.add('theme-change')
    document.startViewTransition(apply).finished.finally(() => root.classList.remove('theme-change'))
  }, [])
  return <ThemeContext value={{ theme, toggle }}>{children}</ThemeContext>
}
