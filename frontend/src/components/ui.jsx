import { CaretLeftIcon, CaretRightIcon, PushPinIcon, XIcon } from '@phosphor-icons/react'
import { motion } from 'motion/react'
import { useEffect, useId, useRef } from 'react'
import { addMonths, money, monthYear } from '../lib'
import CountUp from '../reactbits/CountUp'
import { useApp } from '../state'

const looks = {
  sun: 'bg-sun text-night hover:brightness-105',
  coal: 'bg-coal text-white dark:bg-sun dark:text-night hover:opacity-90',
  line: 'border border-line bg-card hover:bg-sun-soft',
  ghost: 'border border-coal-line text-white hover:bg-coal-lift',
  alert: 'bg-alert text-white dark:text-night hover:opacity-90',
}

export function Button({ look = 'sun', small, className = '', type = 'button', ...rest }) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 font-semibold whitespace-nowrap transition active:scale-[.97] disabled:opacity-50 ${small ? 'min-h-11 rounded-xl px-3.5 text-sm' : 'min-h-13 rounded-2xl px-5'} ${looks[look]} ${className}`}
      {...rest}
    />
  )
}

export const Card = ({ className = '', ...rest }) => <div className={`rounded-3xl bg-card shadow-card ${className}`} {...rest} />

export const Coal = ({ className = '', ...rest }) => <div className={`on-coal rounded-3xl bg-coal text-white ${className}`} {...rest} />

export const Tag = ({ alert, className = '', ...rest }) => (
  <span className={`inline-block rounded-md px-2 py-0.5 text-xs font-semibold ${alert ? 'bg-alert-soft text-alert' : 'bg-sun-soft text-sun-ink'} ${className}`} {...rest} />
)

export const IconTile = ({ icon: Icon, strong, className = '' }) => (
  <span className={`grid size-11 shrink-0 place-items-center rounded-2xl ${strong ? 'bg-sun text-night' : 'bg-sun-soft text-sun-ink'} ${className}`}>
    <Icon size={22} weight="fill" aria-hidden />
  </span>
)

export const RollingMoney = ({ value, className = '' }) => (
  <CountUp to={value} from={0} mode="roll" duration={0.9} separator="," prefix="৳" className={className} />
)

export function Ring({ value, size = 60, tone = '#f6cb60', children }) {
  const r = size / 2 - 3
  return (
    <span className="relative inline-grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeOpacity=".16" strokeWidth="3.5" />
        {value > 0 && (
          <motion.circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={tone} strokeWidth="4" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: Math.min(1, value) }} transition={{ duration: 0.8, ease: 'easeOut' }} />
        )}
      </svg>
      <span className="relative font-bold">{children}</span>
    </span>
  )
}

export function Figures({ items }) {
  return (
    <Card className="grid grid-cols-3 py-4">
      {items.map(([label, value, alert], i) => (
        <div key={label} className={`px-3 sm:px-5 ${i ? 'border-l border-line' : ''}`}>
          <div className="text-xs font-medium text-soft sm:text-sm">{label}</div>
          <div className={`mt-0.5 text-[15px] font-bold sm:text-2xl sm:tracking-tight ${alert ? 'text-alert' : ''}`}>{typeof value === 'number' ? money(value) : value}</div>
        </div>
      ))}
    </Card>
  )
}

export function MonthPicker({ month, onChange, max = 0, field }) {
  const { session } = useApp()
  const now = `${session.today.slice(0, 7)}-01`
  const button = 'grid size-11 place-items-center rounded-xl hover:bg-black/5 disabled:opacity-30 dark:hover:bg-white/10'
  return (
    <div className={`flex items-center gap-1 ${field ? 'text-field-ink' : ''}`}>
      <button type="button" className={button} onClick={() => onChange(addMonths(month, -1))} aria-label="Previous month"><CaretLeftIcon weight="bold" /></button>
      <span className="min-w-32 text-center font-semibold" aria-live="polite">{monthYear(month)}</span>
      <button type="button" className={button} disabled={month >= addMonths(now, max)} onClick={() => onChange(addMonths(month, 1))} aria-label="Next month"><CaretRightIcon weight="bold" /></button>
    </div>
  )
}

export function Tabs({ label, value, onChange, options }) {
  const id = useId()
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map(([key, text, count]) => (
        <button key={key} type="button" aria-pressed={value === key} onClick={() => onChange(key)} className={`relative flex min-h-11 items-center gap-2 rounded-2xl px-4 font-medium ${value === key ? 'text-sun-ink' : 'bg-card shadow-card'}`}>
          {value === key && <motion.span layoutId={id} className="absolute inset-0 rounded-2xl bg-sun-soft" transition={{ type: 'spring', bounce: 0.2, duration: 0.4 }} />}
          <span className="relative">{text}</span>
          {count !== undefined && <span className="relative rounded-md border border-current/20 px-1.5 text-xs leading-5 font-bold">{count}</span>}
        </button>
      ))}
    </div>
  )
}

export function Field({ label, hint, dark, children }) {
  return (
    <label className="block">
      <span className={`mb-1.5 block text-sm font-medium ${dark ? 'text-coal-soft' : 'text-soft'}`}>{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-sm text-soft">{hint}</span>}
    </label>
  )
}
export const inputClass = 'w-full min-h-13 rounded-2xl border border-line bg-page px-4 py-3 text-base text-ink outline-offset-0 placeholder:text-soft/70'

export function Dialog({ open, onClose, title, children }) {
  const ref = useRef(null)
  const id = useId()
  useEffect(() => {
    const d = ref.current
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onClose={onClose}
      onClick={e => e.target === e.currentTarget && onClose()}
      className="m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-3xl bg-card p-0 text-ink backdrop:bg-black/50 sm:m-auto sm:max-w-lg sm:rounded-3xl"
    >
      {open && (
        <motion.div initial={{ opacity: 0, y: 28 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', bounce: 0.15, duration: 0.4 }} className="p-5 pb-8 sm:p-7">
          <div className="mb-5 flex items-center justify-between gap-4">
            <h2 id={id} className="text-xl font-bold tracking-tight">{title}</h2>
            <button type="button" onClick={onClose} aria-label="Close" className="grid size-11 place-items-center rounded-xl hover:bg-sun-soft"><XIcon weight="bold" size={18} /></button>
          </div>
          {children}
        </motion.div>
      )}
    </dialog>
  )
}

export function Confirm({ ask, onClose }) {
  const { say, refresh } = useApp()
  return (
    <Dialog open={!!ask} onClose={onClose} title={ask?.title ?? ''}>
      <p className="mb-6 text-soft">{ask?.text}</p>
      <div className="grid grid-cols-2 gap-3">
        <Button look="line" onClick={onClose}>Keep it</Button>
        <Button
          look="alert"
          onClick={async () => {
            onClose()
            try {
              await ask.run()
              say(ask.done)
              refresh()
            } catch (e) {
              say(e.message, true)
            }
          }}
        >
          {ask?.action}
        </Button>
      </div>
    </Dialog>
  )
}

export function PinButton({ itemKey, className = '' }) {
  const { pins, savePins, say } = useApp()
  if (!pins.available.includes(itemKey)) return null
  const on = pins.pins.includes(itemKey)
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => {
        savePins(on ? pins.pins.filter(k => k !== itemKey) : [...pins.pins, itemKey])
        say(on ? 'Unpinned from your home page' : 'Pinned to your home page')
      }}
      className={`inline-flex min-h-11 items-center gap-2 rounded-xl px-3.5 text-sm font-semibold ${on ? 'bg-night text-white dark:bg-sun dark:text-night' : 'border border-current/25'} ${className}`}
    >
      <motion.span key={String(on)} initial={{ rotate: -40, y: -5 }} animate={{ rotate: 0, y: 0 }} transition={{ type: 'spring', bounce: 0.6 }}>
        <PushPinIcon size={16} weight={on ? 'fill' : 'bold'} className={on ? 'text-sun dark:text-night' : ''} />
      </motion.span>
      {on ? 'Pinned' : 'Pin'}
    </button>
  )
}

export const Empty = ({ children }) => <p className="px-2 py-8 text-center text-soft">{children}</p>

export function Problem({ error }) {
  const { refresh } = useApp()
  return (
    <Card className="grid justify-items-center gap-4 p-8 text-center">
      <p>{error}</p>
      <Button small onClick={refresh}>Try again</Button>
    </Card>
  )
}

export const Loading = () => <div aria-busy="true" className="grid animate-pulse gap-4"><div className="h-24 rounded-3xl bg-line/60" /><div className="h-72 rounded-3xl bg-line/60" /></div>

/* The coloured band behind the top of a page. Content after it overlaps the band. */
export function Band({ title, aside, children }) {
  return (
    <div className="relative -mx-4 -mt-4 bg-field px-4 pt-4 pb-6 text-field-ink sm:-mx-6 sm:px-6 lg:mx-0 lg:mt-0 lg:rounded-[2rem] lg:p-8 max-lg:rounded-b-[2rem]">
      <div className="mb-5 flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
        {aside}
      </div>
      {children}
    </div>
  )
}
export const PageHead = ({ title, children }) => (
  <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-2">
    <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
    {children}
  </div>
)
