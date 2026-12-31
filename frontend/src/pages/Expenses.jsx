import { CaretDownIcon, PlusIcon } from '@phosphor-icons/react'
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { Link } from 'react-router'
import EntryList from '../components/EntryList'
import { Button, Card, Coal, Confirm, Empty, Figures, IconTile, Loading, MonthPicker, PageHead, PinButton, Problem, Ring, Tabs } from '../components/ui'
import { ITEMS } from '../items'
import { money, monthName, monthParam } from '../lib'
import { useApp, useGet } from '../state'

export default function Expenses() {
  const { user, month, setMonth, setDialog } = useApp()
  const q = month ? `?month=${monthParam(month)}` : ''
  const overview = useGet(`overview${q}`)
  const expenses = useGet(`expenses${q}`)
  const income = useGet(`other-income${q}`)
  const [tab, setTab] = useState('expenses')
  const [open, setOpen] = useState('maintenance')
  const [ask, setAsk] = useState(null)
  const error = overview.error || expenses.error || income.error
  if (error) return <Problem error={error} />
  if (!overview.data || !expenses.data || !income.data) return <Loading />

  const o = overview.data
  const committee = user.role === 'committee'
  return (
    <>
      <PageHead title="Expenses"><MonthPicker month={o.month} onChange={setMonth} /></PageHead>
      <Figures items={[['Income', o.income], ['Expenses', o.expenses, true], ['Balance', o.balance, o.balance < 0]]} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs label="What to show" value={tab} onChange={setTab} options={[['expenses', 'Expenses', expenses.data.entries.length], ['income', 'Other income', income.data.entries.length]]} />
        <span className="flex gap-2">
          <PinButton itemKey="balance" />
          {committee && <Button small onClick={() => setDialog({ kind: tab === 'income' ? 'income' : 'expense' })}><PlusIcon weight="bold" />Add {tab === 'income' ? 'income' : 'expense'}</Button>}
        </span>
      </div>

      {tab === 'expenses' ? (
        <Coal className="grid gap-3 p-3 sm:p-5">
          {o.categories.map(c => {
            const item = ITEMS[c.key]
            const rows = expenses.data.entries.filter(e => e.category === c.key)
            const on = open === c.key
            const share = o.expenses ? c.amount / o.expenses : 0
            return (
              <section key={c.key} className={`rounded-[1.25rem] border transition-colors ${on ? 'border-sun bg-sun text-night' : 'border-coal-line'}`}>
                <h2>
                  <button type="button" aria-expanded={on} onClick={() => setOpen(on ? null : c.key)} className="flex min-h-18 w-full items-center gap-3 rounded-[1.25rem] p-3 text-left sm:px-4">
                    <IconTile icon={item.icon} strong className={on ? 'bg-[#fff4d8]!' : ''} />
                    <span className="min-w-0"><b className={`block font-semibold ${on ? '' : 'text-sun'}`}>{item.name}</b><span className="block truncate text-sm">{item.about}</span></span>
                    <span className="ml-auto max-sm:hidden"><Ring value={share} size={46} tone={on ? '#1e1e1e' : undefined}><span className="text-xs">{Math.round(share * 100)}%</span></Ring></span>
                    <b className="min-w-20 text-right font-bold max-sm:ml-auto">{money(c.amount)}</b>
                    <CaretDownIcon weight="bold" className={`shrink-0 transition-transform ${on ? 'rotate-180' : ''}`} aria-hidden />
                  </button>
                </h2>
                <AnimatePresence initial={false}>
                  {on && (
                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25 }} className="overflow-hidden">
                      <div className="px-4 pb-3 sm:pl-[4.75rem]">
                        {rows.length ? <EntryList rows={rows} path="expenses" onAsk={setAsk} /> : <p className="py-2">Nothing recorded for {monthName(o.month)}.</p>}
                        <Link to={`/items/${c.key}`} className="mt-1 inline-flex min-h-11 items-center font-semibold underline underline-offset-4">See the last 6 months</Link>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </section>
            )
          })}
        </Coal>
      ) : (
        <Card className="p-4 sm:p-6">
          <p className="flex justify-between gap-4 border-b border-line pb-3"><span>Service charges received in {monthName(o.month)}</span><b className="font-semibold">{money(o.service_income)}</b></p>
          {income.data.entries.length ? <EntryList rows={income.data.entries} path="other-income" onAsk={setAsk} /> : <Empty>No other income recorded for {monthName(o.month)}.</Empty>}
        </Card>
      )}
      <Confirm ask={ask} onClose={() => setAsk(null)} />
    </>
  )
}
