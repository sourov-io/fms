import { PlusIcon } from '@phosphor-icons/react'
import { useState } from 'react'
import { Navigate, useParams } from 'react-router'
import Bars from '../components/Bars'
import EntryList from '../components/EntryList'
import Folder from '../components/Folder'
import { Band, Button, Card, Coal, Confirm, Empty, Loading, MonthPicker, PinButton, Problem, RollingMoney } from '../components/ui'
import { CATEGORY_KEYS, ITEMS } from '../items'
import { money, monthName, monthParam } from '../lib'
import { useApp, useGet } from '../state'

export default function Item() {
  const { key } = useParams()
  const { user, building, month, setMonth, setDialog } = useApp()
  const q = month ? `?month=${monthParam(month)}` : ''
  const known = CATEGORY_KEYS.includes(key)
  const overview = useGet(known ? `overview${q}` : null)
  const expenses = useGet(known ? `expenses${q}` : null)
  const [ask, setAsk] = useState(null)
  if (!known) return <Navigate to="/expenses" replace />
  if (overview.error || expenses.error) return <Problem error={overview.error || expenses.error} />
  if (!overview.data || !expenses.data) return <Loading />

  const o = overview.data
  const rows = o.history[key]
  const now = rows.at(-1).amount
  const change = now - rows.at(-2).amount
  const entries = expenses.data.entries.filter(e => e.category === key)
  return (
    <>
      <Band title={ITEMS[key].name} aside={<MonthPicker field month={o.month} onChange={setMonth} />}>
        <Folder tab={monthName(o.month)} side={<PinButton itemKey={key} />}>
          <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
            <div><p className="text-soft">Building total</p><p className="text-4xl font-bold tracking-tight sm:text-5xl"><RollingMoney value={now} /></p></div>
            {now > 0 && building.flats > 0 && <div><p className="text-soft">Spread over {building.flats} flats</p><p className="text-xl font-bold">{money(Math.round(now / building.flats))} each</p></div>}
          </div>
          {user.role === 'owner' && <p className="mt-3 text-soft">Paid from the service charge. Nothing extra to pay.</p>}
        </Folder>
      </Band>
      <div className="grid items-start gap-6 lg:grid-cols-[1.3fr_1fr]">
        <Coal className="p-5 sm:p-7">
          <div className="mb-2 flex flex-wrap justify-between gap-x-4">
            <h2 className="text-lg font-bold">Last 6 months</h2>
            {now > 0 && <p className="text-coal-soft">{change ? `${change > 0 ? 'Up' : 'Down'} ${money(Math.abs(change))} from` : 'Same as'} {monthName(rows.at(-2).month)}</p>}
          </div>
          <Bars rows={rows} month={o.month} onPick={setMonth} />
        </Coal>
        <Card className="p-5 sm:p-6">
          <div className="mb-1 flex min-h-11 items-center justify-between">
            <h2 className="text-lg font-bold">{monthName(o.month)} entries</h2>
            {user.role === 'committee' && <Button small onClick={() => setDialog({ kind: 'expense', category: key })}><PlusIcon weight="bold" />Add</Button>}
          </div>
          {entries.length ? <EntryList rows={entries} path="expenses" onAsk={setAsk} /> : <Empty>Nothing recorded for {monthName(o.month)}.</Empty>}
        </Card>
      </div>
      <Confirm ask={ask} onClose={() => setAsk(null)} />
    </>
  )
}
