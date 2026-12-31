import { ArrowDownIcon, ArrowUpIcon, DotsSixVerticalIcon, PushPinIcon, PushPinSlashIcon } from '@phosphor-icons/react'
import { AnimatePresence, motion, Reorder, useDragControls } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { Card, Coal, Empty, IconTile, Loading, PageHead } from '../components/ui'
import { ITEMS } from '../items'
import { useApp } from '../state'

export default function Pins() {
  const { pins, savePins } = useApp()
  const [order, setOrder] = useState(pins.pins)
  useEffect(() => setOrder(pins.pins), [pins])
  if (!pins.available.length) return <Loading />
  const rest = pins.available.filter(k => !order.includes(k))
  const move = (i, by) => {
    const next = [...order]
    next.splice(i + by, 0, next.splice(i, 1)[0])
    savePins(next)
  }
  return (
    <>
      <PageHead title="Your pins" />
      <p className="-mt-4 max-w-xl text-soft">Pinned items show on your home page in this order. Changes save by themselves, and only you see them.</p>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card className="p-3 sm:p-5">
          <h2 className="px-2 pt-2 pb-3 text-lg font-bold">On your home page</h2>
          {!order.length && <Empty>Nothing pinned yet. Add an item from the list.</Empty>}
          <Reorder.Group axis="y" values={order} onReorder={setOrder} className="grid gap-2">
            {order.map((key, i) => <Pinned key={key} id={key} first={i === 0} last={i === order.length - 1} onDrop={() => savePins(order)} onMove={by => move(i, by)} onRemove={() => savePins(order.filter(k => k !== key))} />)}
          </Reorder.Group>
        </Card>
        <Coal className="p-3 sm:p-5">
          <h2 className="px-2 pt-2 pb-3 text-lg font-bold">Add a pin</h2>
          {!rest.length && <p className="px-2 pb-4 text-coal-soft">Everything is pinned.</p>}
          <ul className="grid gap-2">
            <AnimatePresence initial={false}>
              {rest.map(key => (
                <motion.li key={key} layout exit={{ opacity: 0, x: -30 }} transition={{ duration: 0.2 }}>
                  <button type="button" onClick={() => savePins([...order, key])} className="flex w-full items-center gap-3 rounded-2xl border border-coal-line p-3 text-left hover:bg-coal-lift">
                    <IconTile icon={ITEMS[key].icon} strong />
                    <span className="min-w-0"><b className="block font-semibold text-sun">{ITEMS[key].name}</b><span className="block text-sm text-coal-soft">{ITEMS[key].about}</span></span>
                    <span className="ml-auto flex items-center gap-1.5 text-sm font-semibold"><PushPinIcon size={17} weight="bold" aria-hidden />Pin</span>
                  </button>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </Coal>
      </div>
    </>
  )
}

function Pinned({ id, first, last, onDrop, onMove, onRemove }) {
  const controls = useDragControls()
  const moved = useRef(false)
  const [dragging, setDragging] = useState(false)
  const item = ITEMS[id]
  const arrow = 'grid size-11 place-items-center rounded-xl hover:bg-black/5 disabled:opacity-25 dark:hover:bg-white/10'
  return (
    <Reorder.Item value={id} dragListener={false} dragControls={controls} onDragStart={() => { moved.current = true; setDragging(true) }} onDragEnd={() => { setDragging(false); if (moved.current) onDrop(); moved.current = false }} whileDrag={{ scale: 1.03, rotate: -1 }} className={`flex items-center gap-1.5 rounded-2xl p-2 transition-colors sm:gap-3 ${dragging ? 'bg-sun text-night' : 'bg-page'}`}>
      <span onPointerDown={e => controls.start(e)} className="grid size-10 shrink-0 cursor-grab touch-none place-items-center active:cursor-grabbing" aria-hidden><DotsSixVerticalIcon size={22} weight="bold" /></span>
      <IconTile icon={item.icon} className="max-sm:hidden" />
      <b className="min-w-0 font-semibold">{item.name}</b>
      <span className="ml-auto flex shrink-0 items-center">
        <button type="button" disabled={first} onClick={() => onMove(-1)} aria-label={`Move ${item.name} up`} className={arrow}><ArrowUpIcon weight="bold" /></button>
        <button type="button" disabled={last} onClick={() => onMove(1)} aria-label={`Move ${item.name} down`} className={arrow}><ArrowDownIcon weight="bold" /></button>
        <button type="button" onClick={onRemove} aria-label={`Unpin ${item.name}`} className={arrow}><PushPinSlashIcon size={18} weight="bold" /></button>
      </span>
    </Reorder.Item>
  )
}
