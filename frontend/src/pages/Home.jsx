import { BankIcon, MoneyIcon, PushPinIcon } from '@phosphor-icons/react'
import { useEffect } from 'react'
import { Link, useNavigate } from 'react-router'
import Building from '../components/Building'
import Folder from '../components/Folder'
import { Band, Button, Card, Empty, IconTile, Loading, MonthPicker, Problem, Ring, RollingMoney, Tag } from '../components/ui'
import { ITEMS } from '../items'
import { dayMonth, methodName, money, monthName, monthParam, plural } from '../lib'
import SpotlightCard from '../reactbits/SpotlightCard'
import { useApp, useGet, useTheme } from '../state'

export default function Home() {
  const { user, month, setMonth } = useApp()
  const overview = useGet(`overview${month ? `?month=${monthParam(month)}` : ''}`)
  const flat = useGet(user.flat ? `flats/${user.flat}` : null)
  const o = overview.data
  // The server picks the opening month; every page then shares it.
  useEffect(() => { if (o && !month) setMonth(o.month) }, [o, month, setMonth])

  if (overview.error || flat.error) return <Problem error={overview.error || flat.error} />
  if (!o || (user.flat && !flat.data)) return <Loading />
  const committee = user.role === 'committee'
  return (
    <>
      <Band title="Home" aside={<MonthPicker field month={o.month} onChange={setMonth} />}>
        <div className="grid items-end gap-8 lg:grid-cols-[1fr_190px]">
          {committee ? <Collected o={o} /> : <MyFlat flat={flat.data} user={user} />}
          <LitBuilding month={o.month} user={user} />
        </div>
      </Band>
      <Pinned o={o} flat={flat.data} />
      {committee && <Recent rows={o.recent} />}
    </>
  )
}

function LitBuilding({ month, user }) {
  const { data } = useGet(user.sees_unpaid ? `flats?month=${monthParam(month)}` : null)
  const status = data && Object.fromEntries(data.flats.map(f => [f.number, f.status]))
  return <div className="-mb-8 hidden h-64 lg:block"><Building key={month + !!data} status={status} mine={user.role === 'owner' ? user.flat : null} className="h-full" /></div>
}

function Collected({ o }) {
  const rings = [['By bank', o.bank_flats], ['In cash', o.cash_flats], ['Still due', o.due_flats, 'var(--alert)']]
  return (
    <Folder tab={monthName(o.month)} side={<Link to="/flats" className="flex min-h-11 items-center gap-2 rounded-xl px-2 text-lg font-medium underline-offset-4 hover:underline">Due <Tag className="text-sm!">{o.due_flats}</Tag></Link>}>
      {o.flats ? (
        <div className="grid items-center gap-5 sm:grid-cols-[1fr_auto]">
          <div>
            <p className="text-soft">Collected for {monthName(o.month)}</p>
            <p className="text-4xl font-bold tracking-tight sm:text-5xl"><RollingMoney value={o.collected} /></p>
            <p className="mt-1 text-soft">of {money(o.charged)} from {o.flats} flats</p>
          </div>
          <div className="flex justify-around gap-6">
            {rings.map(([label, n, tone]) => (
              <div key={label} className="grid justify-items-center gap-1.5 text-sm font-medium"><Ring value={n / o.flats} size={64} tone={tone}><span className="text-lg">{n}</span></Ring>{label}</div>
            ))}
          </div>
        </div>
      ) : (
        <p className="py-6 text-soft">No slips were made for this month. <Link to="/slips" className="font-semibold text-ink underline underline-offset-4">Go to slips</Link></p>
      )}
    </Folder>
  )
}

function MyFlat({ flat, user }) {
  if (!flat) return <Folder tab="My flat"><p className="py-6 text-soft">Your number isn't linked to a flat yet. Ask the building committee to add it.</p></Folder>
  const unpaid = flat.months.filter(m => m.paid < m.amount)
  return (
    <Folder tab={<>My flat {user.flat}</>} side={flat.owed > 0 && <Tag alert className="text-sm!">Due</Tag>}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-soft">{flat.owed ? 'To pay' : 'Nothing to pay'}</p>
          <p className="text-4xl font-bold tracking-tight sm:text-5xl"><RollingMoney value={flat.owed} /></p>
          <p className={`mt-1 ${unpaid.length ? 'font-medium text-alert' : 'text-soft'}`}>{unpaid.length ? `For ${unpaid.map(m => monthName(m.month)).reverse().join(', ')}` : 'Every month is paid. Thank you.'}</p>
        </div>
        <LinkButton to="/slips">View slip</LinkButton>
      </div>
    </Folder>
  )
}
const LinkButton = ({ to, children }) => <Link to={to} className="inline-flex min-h-12 items-center rounded-2xl bg-night px-5 font-semibold text-white hover:opacity-90 dark:bg-sun dark:text-night">{children}</Link>

function pinFacts(key, o, flat) {
  if (key === 'my-dues') {
    const n = flat?.months.filter(m => m.paid < m.amount).length ?? 0
    return { value: flat?.owed ?? 0, note: n ? `${plural(n, 'month')} unpaid` : 'All paid', alert: n > 0 }
  }
  if (key === 'unpaid') return { value: o.charged - o.collected, note: `${o.due_flats} of ${o.flats} flats`, share: o.flats ? o.due_flats / o.flats : 0 }
  if (key === 'balance') return { value: o.balance, note: `${money(o.income)} in, ${money(o.expenses)} out`, share: o.income ? Math.max(0, o.balance / o.income) : 0 }
  const rows = o.history[key]
  const now = rows.at(-1).amount
  const change = now - rows.at(-2).amount
  const before = monthName(rows.at(-2).month)
  return { value: now, note: !now ? 'Nothing recorded yet' : change ? `${change > 0 ? 'Up' : 'Down'} ${money(Math.abs(change))} from ${before}` : `Same as ${before}`, share: o.expenses ? now / o.expenses : 0 }
}

function Pinned({ o, flat }) {
  const { pins } = useApp()
  const { theme } = useTheme()
  const navigate = useNavigate()
  return (
    <section aria-labelledby="pinned">
      <div className="mb-3 flex min-h-11 items-center justify-between">
        <h2 id="pinned" className="text-lg font-bold">Pinned by you</h2>
        {pins.pins.length > 0 && <Link to="/pins" className="flex min-h-11 items-center px-2 font-medium underline underline-offset-4">Edit pins</Link>}
      </div>
      {pins.available.length > 0 && !pins.pins.length ? (
        <Card className="grid justify-items-center gap-3 p-8 text-center">
          <span className="grid size-14 place-items-center rounded-full bg-sun text-night"><PushPinIcon size={28} weight="fill" /></span>
          <p className="text-lg font-bold">Pin what you check most</p>
          <p className="max-w-sm text-soft">Pinned items stay on your home page. Only you see your pins.</p>
          <Button onClick={() => navigate('/pins')} className="mt-2">Choose what to pin</Button>
        </Card>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {pins.pins.map((key, i) => {
            const item = ITEMS[key]
            const fact = pinFacts(key, o, flat)
            const first = i === 0
            return (
              <SpotlightCard key={key} theme={theme} spotlightColor="#f6cb60" intensity={first || theme === 'dark' ? 0.28 : 0.9} proximity={0} className={`rounded-3xl p-0! ${first ? 'on-coal text-white' : ''}`} style={{ '--spotlight-card-surface': first ? 'var(--coal)' : 'var(--card)', '--spotlight-card-shadow': 'var(--shadow)', '--spotlight-card-border': 'transparent' }}>
                <Link to={item.to} className="flex h-full min-h-48 flex-col rounded-3xl p-4 sm:p-5">
                  <IconTile icon={item.icon} strong={first} />
                  <span className="mt-4 text-[15px] font-semibold">{item.name}</span>
                  <span className="text-xl font-bold tracking-tight sm:text-2xl"><RollingMoney value={fact.value} /></span>
                  <span className={`mt-1 text-sm ${first ? 'text-coal-soft' : 'text-soft'}`}>{fact.note}</span>
                  {fact.share !== undefined && <span className={`mt-auto block h-1.5 overflow-hidden rounded-full ${first ? 'bg-coal-lift' : 'bg-line'}`} aria-hidden><span className="block h-full rounded-full bg-sun" style={{ width: `${Math.min(100, fact.share * 100)}%` }} /></span>}
                </Link>
              </SpotlightCard>
            )
          })}
        </div>
      )}
    </section>
  )
}

function Recent({ rows }) {
  return (
    <section aria-labelledby="recent">
      <h2 id="recent" className="mb-3 text-lg font-bold">Latest payments</h2>
      <Card className="px-4 sm:px-6">
        {!rows.length && <Empty>Payments you record will show here.</Empty>}
        <ul className="grid lg:grid-cols-2 lg:gap-x-10">
          {rows.map(p => (
            <li key={p.id} className="border-b border-line last:border-0 lg:nth-last-2:border-0">
              <Link to={`/flats/${p.flat}`} className="flex items-center gap-3 py-3.5">
                <IconTile icon={p.method === 'bank' ? BankIcon : MoneyIcon} />
                <span className="min-w-0"><b className="block font-semibold">Flat {p.flat}</b><span className="text-sm text-soft">{dayMonth(p.received_on)}{p.for_month.slice(0, 7) !== p.received_on.slice(0, 7) && `, for ${monthName(p.for_month)}`}</span></span>
                <span className="ml-auto text-right"><Tag>{methodName(p.method)}</Tag><b className="block font-semibold">{money(p.amount)}</b></span>
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </section>
  )
}
