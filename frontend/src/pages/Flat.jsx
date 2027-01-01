import { BankIcon, MoneyIcon, PhoneXIcon } from '@phosphor-icons/react'
import { motion } from 'motion/react'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { api } from '../api'
import Folder from '../components/Folder'
import { Band, Button, Card, Coal, Dialog, Empty, Field, IconTile, inputClass, Loading, PinButton, Problem, RollingMoney, Tag } from '../components/ui'
import { dayMonth, methodName, money, monthShort, monthYear, ordinal, phoneText } from '../lib'
import { useApp, useGet } from '../state'

export default function Flat({ own }) {
  const { user, building, session, setDialog, setAsk } = useApp()
  const params = useParams()
  const number = own ? user.flat : params.number
  const { data: flat, error } = useGet(`flats/${number}`)
  const [year, setYear] = useState(null)
  const [editing, setEditing] = useState(false)
  if (error) return <Problem error={error} />
  if (!flat) return <Loading />

  const committee = user.role === 'committee'
  const years = [...new Set(flat.months.map(m => m.month.slice(0, 4)))]
  // In January the current year is nearly empty, so open on last year.
  const shown = year ?? (years.length > 1 && session.today.slice(5, 7) === '01' ? years[1] : years[0])
  const months = flat.months.filter(m => m.month.startsWith(shown ?? '')).reverse()

  return (
    <>
      <Band
        title={own ? 'My flat' : `Flat ${flat.number}`}
        aside={own ? <PinButton itemKey="my-dues" /> : <Button small look="line" className="text-ink" onClick={() => setEditing(true)}>Edit flat</Button>}
      >
        <Folder
          tab={own ? `Flat ${flat.number}` : ordinal(flat.floor) + ' floor'}
          side={years.length > 1 && (
            <span role="group" aria-label="Year" className="flex gap-1">
              {years.slice(0, 3).map(y => <button key={y} type="button" aria-pressed={y === shown} onClick={() => setYear(y)} className={`min-h-11 rounded-xl px-3 font-semibold ${y === shown ? 'underline decoration-2 underline-offset-8' : 'opacity-75'}`}>{y}</button>)}
            </span>
          )}
        >
          <div className="grid gap-6 lg:grid-cols-[1fr_1.6fr]">
            <div className="flex flex-col items-start">
              <p className="text-soft">{flat.owed ? 'To pay now' : 'Nothing to pay'}</p>
              <p className="text-4xl font-bold tracking-tight sm:text-5xl"><RollingMoney value={flat.owed} /></p>
              <p className="mt-2 text-soft">{money(flat.monthly_charge)} each month</p>
              {!own && <p className="mt-1 text-soft">{flat.owner_name || 'No owner name yet'}{flat.phone && <>, <a className="underline underline-offset-4" href={`tel:${flat.phone}`}>{phoneText(flat.phone)}</a></>}</p>}
              <div className="mt-5 flex flex-wrap gap-2">
                {committee && !own && flat.owed > 0 && <Button onClick={() => setDialog({ kind: 'payment', flat: flat.number })}>Record payment</Button>}
                {own && <Link to="/slips" className="inline-flex min-h-13 items-center rounded-2xl bg-sun px-5 font-semibold text-night">View slip</Link>}
              </div>
            </div>
            <div className="grid grid-cols-3 content-start gap-2 sm:grid-cols-4 lg:grid-cols-6">
              {months.map((m, i) => {
                const paid = m.paid >= m.amount
                return (
                  <motion.div key={m.month} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.025 }} className={`rounded-2xl py-3 text-center ${paid ? 'bg-sun-soft' : 'ring-2 ring-alert ring-inset'}`}>
                    <b className="block font-semibold">{monthShort(m.month)}</b>
                    <span className={`text-sm ${paid ? 'text-sun-ink' : 'font-semibold text-alert'}`}>{paid ? m.methods.map(methodName).join(', ') : m.paid ? `${money(m.amount - m.paid)} due` : 'Due'}</span>
                  </motion.div>
                )
              })}
              {!months.length && <p className="col-span-full text-soft">No slips have been made for this flat yet.</p>}
            </div>
          </div>
        </Folder>
      </Band>

      <div className={`grid items-start gap-6 ${own ? 'lg:grid-cols-[1fr_1.4fr]' : ''}`}>
        {own && <Coal className="p-5 sm:p-7"><h2 className="mb-2 text-lg font-bold">How to pay</h2><p className="leading-relaxed whitespace-pre-line text-coal-soft">{building.how_to_pay || 'Ask the building committee how to pay.'}</p></Coal>}
        <Card className="p-4 sm:p-6">
          <h2 className="mb-2 text-lg font-bold">Payments</h2>
          {!flat.payments.length && <Empty>No payments recorded yet.</Empty>}
          <ul>
            {flat.payments.map(p => (
              <li key={p.id} className="flex items-center gap-3 border-b border-line py-3 last:border-0">
                <IconTile icon={p.method === 'bank' ? BankIcon : MoneyIcon} />
                <span className="min-w-0">
                  <b className="block font-semibold">{monthYear(p.for_month)}</b>
                  <span className="block truncate text-sm text-soft">{methodName(p.method)}, {dayMonth(p.received_on)}{p.reference && `, ref. ${p.reference}`}</span>
                </span>
                <b className="ml-auto font-semibold">{money(p.amount)}</b>
                {committee && !own && (
                  <button type="button" className="min-h-11 rounded-xl px-2 text-sm font-medium text-alert underline underline-offset-4" aria-label={`Cancel the payment for ${monthYear(p.for_month)}`}
                    onClick={() => setAsk({ what: 'cancel this payment', text: `${money(p.amount)} for ${monthYear(p.for_month)} will be owed again by flat ${flat.number}.`, action: 'Yes, cancel it', done: 'Payment cancelled', run: () => api(`payments/${p.id}`, 'DELETE') })}>
                    Cancel
                  </button>
                )}
              </li>
            ))}
          </ul>
        </Card>
      </div>
      <Dialog open={editing} onClose={() => setEditing(false)} title={`Edit flat ${flat.number}`}><EditFlat flat={flat} onDone={() => setEditing(false)} /></Dialog>
    </>
  )
}

function EditFlat({ flat, onDone }) {
  const { say, refresh, setAsk } = useApp()
  const [form, setForm] = useState({ owner_name: flat.owner_name, phone: flat.phone && phoneText(flat.phone), monthly_charge: String(flat.monthly_charge) })
  const [error, setError] = useState('')
  const set = key => e => setForm({ ...form, [key]: e.target.value })
  return (
    <form className="grid gap-4" onSubmit={async e => {
      e.preventDefault()
      const save = () => api(`flats/${flat.number}`, 'PATCH', form)
      if (flat.phone && !form.phone.trim()) {
        setAsk({ icon: PhoneXIcon, what: "remove the owner's number", text: `${phoneText(flat.phone)} will no longer be able to log in for flat ${flat.number}.`, action: 'Yes, remove it', done: 'Flat saved', run: async () => { await save(); onDone() } })
        return
      }
      try {
        await save()
        say('Flat saved')
        refresh()
        onDone()
      } catch (err) { setError(err.message) }
    }}>
      <Field label="Owner's name"><input maxLength={100} value={form.owner_name} onChange={set('owner_name')} className={inputClass} /></Field>
      <Field label="Owner's mobile number" hint="The owner logs in with this number. Changing it stops the old number from working."><input type="tel" value={form.phone} onChange={set('phone')} placeholder="01712 345678" className={inputClass} /></Field>
      <Field label="Monthly service charge in taka" hint="Used for new slips. Slips already made don't change."><input required inputMode="numeric" value={form.monthly_charge} onChange={set('monthly_charge')} className={inputClass} /></Field>
      {error && <p role="alert" className="rounded-xl bg-alert-soft px-4 py-3 text-alert">{error}</p>}
      <Button type="submit">Save flat</Button>
    </form>
  )
}
