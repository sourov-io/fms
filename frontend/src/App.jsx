import { useEffect, useState } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import Building from './components/Building'
import Shell from './components/Shell'
import { Button } from './components/ui'
import Expenses from './pages/Expenses'
import Flat from './pages/Flat'
import Flats from './pages/Flats'
import Home from './pages/Home'
import Item from './pages/Item'
import Login from './pages/Login'
import Pins from './pages/Pins'
import Settings from './pages/Settings'
import Slips from './pages/Slips'
import { useApp } from './state'

// Blank at first, because the answer usually comes at once.
function Waking() {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), 2500)
    return () => clearTimeout(t)
  }, [])
  return (
    <div className="grid min-h-dvh place-content-center justify-items-center gap-6 bg-field p-6 text-center text-field-ink" aria-busy="true">
      {slow && <><Building className="h-64 w-32" /><p role="status">Starting the server. This can take a minute.</p></>}
    </div>
  )
}

export default function App() {
  const { session, user, failed, load } = useApp()
  if (failed)
    return (
      <div className="grid min-h-dvh place-content-center justify-items-center gap-4 p-6 text-center">
        <p>{failed}</p>
        <Button onClick={load}>Try again</Button>
      </div>
    )
  if (!session) return <Waking />
  if (!user) return <Login />
  const committee = user.role === 'committee'
  return (
    <Routes>
      <Route element={<Shell />}>
        <Route index element={<Home />} />
        {user.sees_unpaid && <Route path="flats" element={<Flats />} />}
        {committee && <Route path="flats/:number" element={<Flat />} />}
        {committee && <Route path="settings" element={<Settings />} />}
        {user.flat && <Route path="my-flat" element={<Flat own />} />}
        <Route path="expenses" element={<Expenses />} />
        <Route path="items/:key" element={<Item />} />
        <Route path="slips" element={<Slips />} />
        <Route path="pins" element={<Pins />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
