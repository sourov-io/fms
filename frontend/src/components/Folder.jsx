/* The tabbed card from the design: a raised tab, then the body. */
export default function Folder({ tab, side, children, className = '' }) {
  return (
    <div className={`text-ink ${className}`}>
      <div className="flex items-stretch">
        <div className="relative flex min-h-14 items-center gap-2 rounded-tl-3xl bg-card pr-2 pl-5 text-lg font-semibold sm:text-xl">
          {tab}
          <svg viewBox="0 0 44 56" preserveAspectRatio="none" className="absolute -right-10 bottom-0 h-full w-11 text-card" aria-hidden>
            <path d="M0 0C24 0 18 56 44 56H0Z" fill="currentColor" />
          </svg>
        </div>
        <div className="ml-12 flex min-w-0 flex-1 items-center text-field-ink">{side}</div>
      </div>
      <div className="rounded-3xl rounded-tl-none bg-card p-5 pt-3 shadow-card">{children}</div>
    </div>
  )
}
