import { useState } from 'react'
import { api } from '../api'
import { Button, Card, Confirm, Field, inputClass, PageHead } from '../components/ui'
import { money } from '../lib'
import { useApp } from '../state'

export default function Settings() {
  const { building, setSession, say, refresh } = useApp()
  const [form, setForm] = useState({ name: building.name, how_to_pay: building.how_to_pay })
  const [charge, setCharge] = useState('')
  const [ask, setAsk] = useState(null)
  const save = async body => {
    const answer = await api('building', 'PATCH', body)
    setSession(s => ({ ...s, building: answer.building }))
    refresh()
  }
  const attempt = async (body, done) => {
    try { await save(body); say(done) } catch (e) { say(e.message, true) }
  }
  const open = building.owners_see_unpaid_flats
  return (
    <>
      <PageHead title="Settings" />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card className="p-5 sm:p-7">
          <form className="grid gap-4" onSubmit={e => { e.preventDefault(); attempt(form, 'Building details saved') }}>
            <h2 className="text-lg font-bold">On every slip</h2>
            <Field label="Building name"><input required maxLength={100} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className={inputClass} /></Field>
            <Field label="How to pay" hint="Add the bank name, account name and account number here."><textarea rows={5} maxLength={600} value={form.how_to_pay} onChange={e => setForm({ ...form, how_to_pay: e.target.value })} className={inputClass} /></Field>
            <Button type="submit">Save details</Button>
          </form>
        </Card>
        <div className="grid gap-6">
          <Card className="p-5 sm:p-7">
            <form className="grid gap-4" onSubmit={e => {
              e.preventDefault()
              setAsk({ title: 'Change every flat?', text: `All ${building.flats} flats will be charged ${money(Number(charge))} on new slips. This replaces any flat with its own amount.`, action: 'Change charge', done: 'Service charge changed', run: async () => { await save({ charge_for_all: charge }); setCharge('') } })
            }}>
              <h2 className="text-lg font-bold">Service charge for all flats</h2>
              <Field label="Monthly amount in taka" hint="To give one flat a different amount, open that flat and choose Edit flat."><input required inputMode="numeric" value={charge} onChange={e => setCharge(e.target.value.replace(/\D/g, ''))} className={inputClass} /></Field>
              <Button type="submit" look="line" disabled={!Number(charge)}>Change for all flats</Button>
            </form>
          </Card>
          <Card className="p-5 sm:p-7">
            <button type="button" role="switch" aria-checked={open} onClick={() => attempt({ owners_see_unpaid_flats: !open }, open ? 'Only the committee sees unpaid flats now' : 'Flat owners can now see unpaid flats')} className="flex w-full items-center gap-4 rounded-xl text-left">
              <span><b className="block text-lg font-bold">Show unpaid flats to owners</b><span className="text-soft">Owners see which flats have not paid. Names and phone numbers stay private.</span></span>
              <span className={`ml-auto flex h-8 w-14 shrink-0 items-center rounded-full p-1 transition-colors ${open ? 'justify-end bg-sun' : 'bg-soft'}`}><span className={`size-6 rounded-full ${open ? 'bg-night' : 'bg-card'}`} /></span>
            </button>
          </Card>
        </div>
      </div>
      <Confirm ask={ask} onClose={() => setAsk(null)} />
    </>
  )
}
