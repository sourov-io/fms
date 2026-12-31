import { DoorIcon, PhoneIcon } from '@phosphor-icons/react'
import { motion } from 'motion/react'
import { useState } from 'react'
import { Link } from 'react-router'
import { Button, Card, Coal, Empty, Figures, IconTile, Loading, MonthPicker, PageHead, Problem, Tabs, Tag } from '../components/ui'
import { money, monthName, monthParam, phoneText } from '../lib'
import { useApp, useGet } from '../state'

const words = { paid: 'paid', due: 'due', none: 'no slip' }

export default function Flats() {
  const { user, month, setMonth, setDialog } = useApp()
  const { data, error } = useGet(`flats${month ? `?month=${monthParam(month)}` : ''}`)
  const [show, setShow] = useState('due')
  const [picked, setPicked] = useState(null)
  if (error) return <Problem error={error} />
  if (!data) return <Loading />

  const committee = user.role === 'committee'
  const groups = { due: data.flats.filter(f => f.status === 'due'), paid: data.flats.filter(f => f.status === 'paid') }
  const dueTotal = groups.due.reduce((t, f) => t + f.due, 0)
  const flat = data.flats.find(f => f.number === picked) ?? groups.due[0] ?? data.flats[0]
  const floors = [...new Set(data.flats.map(f => f.floor))].sort((a, b) => b - a)
  const columns = Math.max(...floors.map(fl => data.flats.filter(f => f.floor === fl).length))

  return (
    <>
      <PageHead title="Flats"><MonthPicker month={data.month} onChange={setMonth} /></PageHead>
      <Figures items={[['Paid', `${groups.paid.length} flats`], ['Due', `${groups.due.length} flats`, groups.due.length > 0], ['To collect', dueTotal]]} />
      <div className="grid items-start gap-6 lg:grid-cols-[1.25fr_1fr]">
        <Coal className="p-4 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-x-5 gap-y-2">
            <h2 className="text-lg font-bold">All {data.flats.length} flats</h2>
            <p className="flex gap-4 text-sm"><Key className="bg-sun">Paid</Key><Key className="border-2 border-ember">Due</Key></p>
          </div>
          <div className="grid gap-1.5">
            {floors.map(floor => (
              <div key={floor} className="grid items-center gap-1.5" style={{ gridTemplateColumns: `1.25rem repeat(${columns}, minmax(0, 1fr))` }}>
                <span className="text-right text-xs text-coal-soft" aria-hidden>{floor}</span>
                {data.flats.filter(f => f.floor === floor).map(f => {
                  const on = committee && f.number === flat.number
                  const look = f.status === 'due' ? (on ? 'bg-ember text-night' : 'border-2 border-ember text-[#ffc3a5]') : f.status === 'paid' ? 'bg-sun text-night' : 'bg-coal-lift text-coal-soft'
                  const cls = `grid h-9 place-items-center rounded-lg text-[13px] font-semibold ${look} ${on ? 'ring-2 ring-white ring-offset-2 ring-offset-coal' : ''}`
                  return committee ? (
                    <motion.button key={f.number} type="button" whileTap={{ scale: 0.9 }} aria-pressed={on} aria-label={`Flat ${f.number}, ${words[f.status]}`} onClick={() => setPicked(f.number)} className={cls}>{f.number}</motion.button>
                  ) : (
                    <span key={f.number} className={cls}>{f.number}<span className="sr-only">, {words[f.status]}</span></span>
                  )
                })}
              </div>
            ))}
          </div>
        </Coal>

        <div className="grid gap-6 max-lg:contents">
          {committee && (
            <motion.div key={flat.number} initial={{ opacity: 0.4, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} className="rounded-3xl bg-sun p-5 text-night max-lg:sticky max-lg:top-2 max-lg:z-10 max-lg:-order-1 max-lg:shadow-card">
              <div className="flex items-center gap-3">
                <span className="grid size-12 place-items-center rounded-2xl bg-[#fff4d8]"><DoorIcon size={24} weight="fill" /></span>
                <div className="min-w-0">
                  <h2 className="text-lg leading-tight font-bold">Flat {flat.number}</h2>
                  <p className="truncate text-[15px]">{flat.owner_name || 'No owner name yet'}</p>
                </div>
                <div className="ml-auto text-right"><p className="text-sm">{flat.owed ? 'Owes in total' : 'All paid'}</p><p className="text-xl font-bold">{money(flat.owed)}</p></div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                {flat.owed > 0 && <Button small look="coal" className="flex-1 dark:bg-night! dark:text-white!" onClick={() => setDialog({ kind: 'payment', flat: flat.number })}>Record payment</Button>}
                <Link to={`/flats/${flat.number}`} className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl border border-night/40 px-3.5 text-sm font-semibold whitespace-nowrap hover:bg-black/5">Open record</Link>
                {flat.phone && <a href={`tel:${flat.phone}`} aria-label={`Call ${phoneText(flat.phone)}`} className="grid size-11 place-items-center rounded-xl border border-night/40 hover:bg-black/5"><PhoneIcon size={19} weight="fill" /></a>}
              </div>
            </motion.div>
          )}
          <Card className="p-4 sm:p-5">
            <Tabs label="Which flats" value={show} onChange={setShow} options={[['due', 'Due', groups.due.length], ['paid', 'Paid', groups.paid.length]]} />
            {!groups[show].length && <Empty>{show === 'due' ? `Nobody owes anything for ${monthName(data.month)}.` : `No flat has paid for ${monthName(data.month)} yet.`}</Empty>}
            <ul className="mt-3 max-h-96 overflow-y-auto">
              {groups[show].map(f => {
                const inside = (
                  <>
                    <IconTile icon={DoorIcon} />
                    <span className="min-w-0"><b className="block font-semibold">Flat {f.number}</b>{f.owner_name && <span className="block truncate text-sm text-soft">{f.owner_name}</span>}</span>
                    <span className="ml-auto">{show === 'due' ? <b className="text-alert">{money(f.due)}</b> : <Tag>Paid</Tag>}</span>
                  </>
                )
                const cls = 'flex w-full items-center gap-3 border-b border-line px-1 py-2.5 text-left'
                return <li key={f.number}>{committee ? <Link to={`/flats/${f.number}`} className={cls}>{inside}</Link> : <span className={cls}>{inside}</span>}</li>
              })}
            </ul>
          </Card>
        </div>
      </div>
    </>
  )
}
const Key = ({ className, children }) => <span className="flex items-center gap-2"><span className={`size-3.5 rounded ${className}`} />{children}</span>
