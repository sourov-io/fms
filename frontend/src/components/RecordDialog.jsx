import { BankIcon, MoneyIcon } from '@phosphor-icons/react'
import { useEffect, useState } from 'react'
import { api } from '../api'
import { CATEGORY_KEYS, ITEMS } from '../items'
import { money } from '../lib'
import { useApp, useGet } from '../state'
import { Button, Dialog, Field, inputClass, Tabs } from './ui'

const KINDS = [['payment', 'Payment'], ['expense', 'Expense'], ['income', 'Other income']]
const TITLES = { payment: 'Record a payment', expense: 'Record an expense', income: 'Record other income' }

export default function RecordDialog() {
  const { dialog, setDialog } = useApp()
  const kind = dialog?.kind ?? 'payment'
  return (
    <Dialog open={!!dialog} onClose={() => setDialog(null)} title={TITLES[kind]}>
      <div className="mb-5"><Tabs label="What to record" value={kind} onChange={k => setDialog({ kind: k })} options={KINDS} /></div>
      {kind === 'payment' ? <PaymentForm start={dialog?.flat} /> : <EntryForm key={kind} kind={kind} start={dialog?.category} />}
    </Dialog>
  )
}

function useSave() {
  const { setDialog, say, refresh } = useApp()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const save = async (path, body, done) => {
    setBusy(true)
    setError('')
    try {
      await api(path, 'POST', body)
      setDialog(null)
      say(done)
      refresh()
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }
  return { busy, error, save }
}

const ErrorLine = ({ children }) => children && <p role="alert" className="rounded-xl bg-alert-soft px-4 py-3 text-[15px] font-medium text-alert">{children}</p>
const cleanAmount = v => v.replace(/[^\d]/g, '')

function PaymentForm({ start }) {
  const { session } = useApp()
  const { data, error: loadError } = useGet('flats')
  const { busy, error, save } = useSave()
  const [flat, setFlat] = useState(start ?? '')
  const [amount, setAmount] = useState(null)
  const [method, setMethod] = useState('bank')
  const [date, setDate] = useState(session.today)
  const [reference, setReference] = useState('')
  const owing = data?.flats.filter(f => f.owed > 0) ?? []
  const chosen = owing.find(f => f.number === flat)
  const value = amount ?? (chosen ? String(chosen.owed) : '')

  if (loadError) return <ErrorLine>{loadError}</ErrorLine>
  if (data && !owing.length) return <p className="py-6 text-center text-soft">No flat has anything to pay right now.</p>
  return (
    <form
      className="grid gap-4"
      onSubmit={e => {
        e.preventDefault()
        save('payments', { flat, amount: value, method, received_on: date, reference: method === 'bank' ? reference : '' }, `${money(Number(value))} recorded for flat ${flat}`)
      }}
    >
      <Field label="Flat">
        <select required value={chosen ? flat : ''} onChange={e => { setFlat(e.target.value); setAmount(null) }} className={inputClass}>
          <option value="" disabled>{data ? 'Choose a flat' : 'Loading flats'}</option>
          {owing.map(f => <option key={f.number} value={f.number}>{f.number}, owes {money(f.owed)}{f.owner_name && ` (${f.owner_name})`}</option>)}
        </select>
      </Field>
      <Field label="Amount in taka" hint={chosen && 'The oldest unpaid month is paid first.'}>
        <input required inputMode="numeric" value={value} onChange={e => setAmount(cleanAmount(e.target.value))} className={`${inputClass} text-2xl! font-bold`} />
      </Field>
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium text-soft">How it was paid</legend>
        <div className="grid grid-cols-2 gap-3">
          {[['bank', 'Bank transfer', BankIcon], ['cash', 'Cash', MoneyIcon]].map(([key, text, Icon]) => (
            <label key={key} className="flex min-h-13 cursor-pointer items-center justify-center gap-2 rounded-2xl border border-line font-semibold transition-colors has-checked:border-sun has-checked:bg-sun has-checked:text-night has-focus-visible:outline-3 has-focus-visible:outline-offset-2">
              <input type="radio" name="method" className="sr-only" checked={method === key} onChange={() => setMethod(key)} />
              <Icon size={21} weight="fill" aria-hidden />{text}
            </label>
          ))}
        </div>
      </fieldset>
      <Field label="Received on"><input required type="date" max={session.today} value={date} onChange={e => setDate(e.target.value)} className={inputClass} /></Field>
      {method === 'bank' && <Field label="Bank reference (optional)"><input maxLength={100} value={reference} onChange={e => setReference(e.target.value)} className={inputClass} /></Field>}
      <ErrorLine>{error}</ErrorLine>
      <Button type="submit" disabled={busy || !chosen || !Number(value)}>{busy ? 'Saving' : 'Save payment'}</Button>
    </form>
  )
}

function EntryForm({ kind, start }) {
  const { session } = useApp()
  const { busy, error, save } = useSave()
  const [form, setForm] = useState({ category: start ?? 'electricity', title: '', amount: '', date: session.today, note: '' })
  const set = key => e => setForm({ ...form, [key]: key === 'amount' ? cleanAmount(e.target.value) : e.target.value })
  const expense = kind === 'expense'
  useEffect(() => { if (start) setForm(f => ({ ...f, category: start })) }, [start])
  return (
    <form
      className="grid gap-4"
      onSubmit={e => {
        e.preventDefault()
        const { category, ...rest } = form
        save(expense ? 'expenses' : 'other-income', expense ? form : rest, `${money(Number(form.amount))} ${expense ? 'expense' : 'income'} recorded`)
      }}
    >
      {expense && (
        <Field label="Category">
          <select value={form.category} onChange={set('category')} className={inputClass}>{CATEGORY_KEYS.map(k => <option key={k} value={k}>{ITEMS[k].name}</option>)}</select>
        </Field>
      )}
      <Field label={expense ? 'What it was for' : 'Where it came from'}>
        <input required maxLength={120} value={form.title} onChange={set('title')} placeholder={expense ? 'Example: Lift servicing' : 'Example: Community hall rent'} className={inputClass} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Amount in taka"><input required inputMode="numeric" value={form.amount} onChange={set('amount')} className={inputClass} /></Field>
        <Field label="Date"><input required type="date" max={session.today} value={form.date} onChange={set('date')} className={inputClass} /></Field>
      </div>
      <Field label="Details (optional)"><textarea rows={2} maxLength={300} value={form.note} onChange={set('note')} className={inputClass} /></Field>
      <ErrorLine>{error}</ErrorLine>
      <Button type="submit" disabled={busy || !form.title.trim() || !Number(form.amount)}>{busy ? 'Saving' : expense ? 'Save expense' : 'Save income'}</Button>
    </form>
  )
}
