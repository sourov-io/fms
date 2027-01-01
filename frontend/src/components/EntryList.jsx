import { TrashIcon } from '@phosphor-icons/react'
import { api } from '../api'
import { dayMonth, money } from '../lib'
import { useApp } from '../state'

/* Expenses or other income. The committee can delete a mistake. */
export default function EntryList({ rows, path }) {
  const { user, setAsk } = useApp()
  return (
    <ul>
      {rows.map(e => (
        <li key={e.id} className="flex items-center gap-3 border-t border-current/15 py-2.5 first:border-0">
          <span className="min-w-0"><span className="block font-medium">{e.title}</span><span className="block text-sm opacity-75">{dayMonth(e.date)}{e.note && `. ${e.note}`}</span></span>
          <b className="ml-auto font-semibold">{money(e.amount)}</b>
          {user.role === 'committee' && (
            <button type="button" aria-label={`Delete ${e.title}`} className="grid size-11 shrink-0 place-items-center rounded-xl hover:bg-current/10"
              onClick={() => setAsk({ icon: TrashIcon, what: `delete “${e.title}”`, text: `${money(e.amount)} on ${dayMonth(e.date)} will be removed from the accounts for everyone.`, action: 'Yes, delete', done: 'Deleted', run: () => api(`${path}/${e.id}`, 'DELETE') })}>
              <TrashIcon size={18} weight="bold" />
            </button>
          )}
        </li>
      ))}
    </ul>
  )
}
