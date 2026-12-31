import { motion } from 'motion/react'
import { money, monthName, monthShort, monthYear } from '../lib'

/* Six months of one expense. Each bar opens its month. */
export default function Bars({ rows, month, onPick }) {
  const top = Math.max(...rows.map(r => r.amount), 1)
  return (
    <div className="grid h-56 grid-cols-6" role="group" aria-label={`Last ${rows.length} months`}>
      {rows.map((r, i) => {
        const on = r.month === month
        return (
          <button key={r.month} type="button" disabled={on} onClick={() => onPick(r.month)} aria-label={`${monthYear(r.month)}, ${money(r.amount)}${on ? '' : `. Show ${monthName(r.month)}`}`} className="group relative flex cursor-pointer flex-col justify-end rounded-xl disabled:cursor-default">
            <span className={`mb-1.5 text-center text-xs font-semibold whitespace-nowrap transition-opacity sm:text-sm ${on ? '' : 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100'}`}>{money(r.amount)}</span>
            <motion.span
              className={`mx-auto w-6 origin-bottom rounded-t ${on ? 'bg-sun' : 'bg-[#8a8270] group-hover:bg-[#b0a68e]'}`}
              style={{ height: `${(r.amount / top) * 68}%` }}
              initial={{ scaleY: 0 }}
              animate={{ scaleY: 1 }}
              transition={{ duration: 0.5, delay: i * 0.05, ease: [0.2, 0.8, 0.2, 1] }}
            />
            <span className={`border-t border-coal-line pt-2 text-center text-sm ${on ? 'font-bold' : 'text-coal-soft'}`}>{monthShort(r.month)}</span>
          </button>
        )
      })}
    </div>
  )
}
