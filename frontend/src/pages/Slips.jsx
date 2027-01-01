import { BroomIcon, CaretLeftIcon, CaretRightIcon, PrinterIcon } from '@phosphor-icons/react'
import { useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { api, isPreview } from '../api'
import { Button, Card, Coal, Empty, Figures, Loading, MonthPicker, PageHead, Problem } from '../components/ui'
import { money, monthName, monthParam, monthYear } from '../lib'
import { useApp, useGet } from '../state'

export default function Slips() {
  const { user, building, session, say, refresh, setAsk } = useApp()
  const [month, setMonth] = useState(`${session.today.slice(0, 7)}-01`)
  const { data, error } = useGet(`slips?month=${monthParam(month)}`)
  const [off, setOff] = useState(() => new Set())
  const [page, setPage] = useState(0)
  const [busy, setBusy] = useState(false)
  const committee = user.role === 'committee'
  const chosen = useMemo(() => data?.slips.filter(s => !off.has(s.flat)) ?? [], [data, off])
  const pages = useMemo(() => Array.from({ length: Math.ceil(chosen.length / 3) }, (_, i) => chosen.slice(i * 3, i * 3 + 3)), [chosen])
  if (error) return <Problem error={error} />
  if (!data) return <Loading />

  const previous = data.slips.reduce((t, s) => t + s.previous, 0)
  const total = data.slips.reduce((t, s) => t + s.total, 0)
  const at = Math.min(page, pages.length - 1)
  const print = () => (isPreview ? say('Printing works on the full website, not in this preview.') : window.print())
  const make = async () => {
    setBusy(true)
    try {
      const { created } = await api('slips', 'POST', { month: monthParam(month) })
      say(`${created} slips made for ${monthName(month)}`)
      refresh()
    } catch (e) { say(e.message, true) }
    setBusy(false)
  }
  const choose = flats => { setOff(new Set(flats)); setPage(0) }
  const clearAll = () => setAsk({ icon: BroomIcon, what: 'clear all selected slips', text: 'Every slip will be unticked, so none will print. The slips themselves are not deleted.', action: 'Yes, clear all', done: 'Selection cleared', run: () => choose(data.slips.map(s => s.flat)) })
  const paper = slips => <div className="paper"><div className="paper-inner">{slips.map(s => <Slip key={s.no} slip={s} month={data.month} building={building} />)}</div></div>

  return (
    <>
      <PageHead title={committee ? 'Monthly slips' : 'My slip'}><MonthPicker month={month} onChange={m => { setMonth(m); setPage(0) }} max={committee ? 1 : 0} /></PageHead>
      {!data.slips.length ? (
        <Card className="grid justify-items-center gap-4 p-8 text-center">
          <p className="text-lg font-bold">No slips for {monthYear(month)} yet</p>
          {committee ? (
            <><p className="max-w-md text-soft">Make one slip for each of the {building.flats} flats, using each flat's own service charge. Unpaid dues are added for you.</p><Button disabled={busy} onClick={make}>{busy ? 'Making slips' : `Make ${monthName(month)} slips`}</Button></>
          ) : (
            <p className="text-soft">The committee will add it at the start of the month.</p>
          )}
        </Card>
      ) : (
        <>
          {committee && <Figures items={[['Slips', String(data.slips.length)], ['Older dues', previous, previous > 0], ['To collect', total]]} />}
          <div className={`grid items-start gap-6 ${committee ? 'lg:grid-cols-[1fr_1.05fr]' : 'mx-auto w-full max-w-xl'}`}>
            {committee && (
              <Card className="p-4 sm:p-5">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-bold">{chosen.length} selected</h2>
                  <Button small look="line" onClick={() => (off.size ? choose([]) : clearAll())}>{off.size ? 'Select all' : 'Clear all'}</Button>
                </div>
                <ul className="max-h-[40rem] overflow-y-auto">
                  {data.slips.map(s => (
                    <li key={s.no}>
                      <label className="flex min-h-14 cursor-pointer items-center gap-3 border-b border-line px-1">
                        <input type="checkbox" className="size-5 accent-[#b98514]" checked={!off.has(s.flat)} onChange={() => { const next = new Set(off); next.has(s.flat) ? next.delete(s.flat) : next.add(s.flat); setOff(next) }} />
                        <span className="min-w-0"><b className="font-semibold">Flat {s.flat}</b>{s.previous > 0 && <span className="block text-sm text-alert">Includes {money(s.previous)} older dues</span>}</span>
                        <b className="ml-auto font-semibold">{s.total ? money(s.total) : 'Paid'}</b>
                      </label>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
            <Coal className="p-4 sm:p-6 lg:sticky lg:top-8">
              <div className="mb-4 flex flex-wrap items-center gap-2">
                {committee && pages.length > 0 && (
                  <><button type="button" disabled={at < 1} onClick={() => setPage(at - 1)} aria-label="Previous page" className="grid size-11 place-items-center rounded-xl border border-coal-line disabled:opacity-30"><CaretLeftIcon weight="bold" /></button>
                  <span className="text-sm">Page {at + 1} of {pages.length}</span>
                  <button type="button" disabled={at >= pages.length - 1} onClick={() => setPage(at + 1)} aria-label="Next page" className="grid size-11 place-items-center rounded-xl border border-coal-line disabled:opacity-30"><CaretRightIcon weight="bold" /></button></>
                )}
                <Button small className="ml-auto" disabled={!chosen.length} onClick={print}><PrinterIcon size={18} weight="fill" />{committee ? `Print ${chosen.length} ${chosen.length === 1 ? 'slip' : 'slips'}` : 'Print slip'}</Button>
              </div>
              {!chosen.length ? <Empty><span className="text-coal-soft">Select at least one flat.</span></Empty> : committee ? <div className="overflow-hidden rounded-lg">{paper(pages[at])}</div> : (
                <div className="paper overflow-hidden rounded-lg" style={{ aspectRatio: '210 / 118' }}><div className="paper-inner" style={{ gridTemplateRows: '1fr', fontSize: '2.35cqw' }}><Slip slip={chosen[0]} month={data.month} building={building} /></div></div>
              )}
            </Coal>
          </div>
          {createPortal(<div className="print-root">{pages.map(p => <div key={p[0].no}>{paper(p)}</div>)}</div>, document.body)}
        </>
      )}
    </>
  )
}

function Slip({ slip: s, month, building }) {
  const line = 'flex justify-between gap-[1em] py-[.42em]'
  return (
    <article className="flex min-h-0 flex-col overflow-hidden border-b border-dashed border-[#999] px-[3.4em] py-[2em] leading-[1.35] last:border-0">
      <header className="flex items-center justify-between gap-[1em] border-b-2 border-night pb-[.8em]">
        <div className="min-w-0"><p className="truncate text-[1.35em] font-bold">{building.name}</p><p>Service charge slip, {monthYear(month)}</p></div>
        <p className="shrink-0 rounded-[.5em] bg-sun px-[.7em] py-[.25em] text-[1.6em] font-bold">Flat {s.flat}</p>
      </header>
      <div className="grid flex-1 grid-cols-[1.35fr_1fr] gap-[2.6em] pt-[.9em]">
        <div>
          <p className={line}><span>Service charge, {monthName(month)}</span><b className="font-semibold">{money(s.amount)}</b></p>
          {s.paid > 0 && <p className={line}><span>Already paid</span><b className="font-semibold">-{money(s.paid)}</b></p>}
          <p className={line}><span>Older dues</span><b className="font-semibold">{money(s.previous)}</b></p>
          <p className={`${line} mt-[.2em] border-t border-[#777] text-[1.2em] font-bold`}><span>Total to pay</span><span>{money(s.total)}</span></p>
        </div>
        <div className="min-w-0"><p className="font-bold">How to pay</p><p className="line-clamp-5 whitespace-pre-line">{building.how_to_pay}</p></div>
      </div>
      <footer className="grid grid-cols-[1fr_1fr_auto] items-end gap-[2em] text-[.92em] text-[#555]"><span className="border-t border-[#999] pt-[.3em]">Received by</span><span className="border-t border-[#999] pt-[.3em]">Date</span><span>Slip {s.no}</span></footer>
    </article>
  )
}
