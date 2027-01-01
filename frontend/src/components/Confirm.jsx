import { WarningIcon } from '@phosphor-icons/react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useId, useRef, useState } from 'react'
import BlurText from '../reactbits/BlurText'
import SpotlightCard from '../reactbits/SpotlightCard'
import { useApp, useTheme } from '../state'
import { Button } from './ui'

const rise = delay => ({ initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 }, transition: { type: 'spring', bounce: 0.25, duration: 0.5, delay } })

/* Asks before deleting, clearing, unpinning or logging out. Open it from any page with
   setAsk({ what, text, action, run, done, keep, icon }), where "what" finishes "Are you sure you want to". */
export default function Confirm() {
  const { ask, setAsk, say, refresh } = useApp()
  const { theme } = useTheme()
  const ref = useRef(null)
  const id = useId()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    if (!ask) setError('')
    else if (!ref.current.open) ref.current.showModal()
  }, [ask])

  const close = () => !busy && setAsk(null)
  const run = async () => {
    setBusy(true)
    setError('')
    try {
      await ask.run()
      setAsk(null)
      if (ask.done) say(ask.done)
      refresh()
    } catch (e) {
      setError(e.message)
    }
    setBusy(false)
  }

  const Icon = ask?.icon ?? WarningIcon
  return (
    <dialog
      ref={ref}
      role="alertdialog"
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-text`}
      onCancel={e => { e.preventDefault(); close() }}
      onClose={() => setAsk(null)}
      className="fixed inset-0 m-0 size-full max-h-none max-w-none overflow-y-auto overflow-x-hidden bg-transparent p-0 text-ink backdrop:bg-transparent"
    >
      {/* The dialog itself closes only after the leaving animation. */}
      <AnimatePresence onExitComplete={() => ref.current?.close()}>
        {ask && (
          <motion.div key="ask" exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="relative grid min-h-full place-items-center p-4">
            <motion.div aria-hidden onClick={close} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25 }} className="fixed inset-0 bg-black/55 backdrop-blur-sm" />
            <motion.div
              initial={{ opacity: 0, scale: 0.82, y: 36, rotateX: 16, filter: 'blur(12px)', transformPerspective: 900 }}
              animate={{ opacity: 1, scale: 1, y: 0, rotateX: 0, filter: 'blur(0px)', transformPerspective: 900 }}
              exit={{ scale: 0.92, y: 14, filter: 'blur(8px)', transition: { duration: 0.18 } }}
              transition={{ type: 'spring', bounce: 0.32, duration: 0.55, filter: { duration: 0.3, ease: 'easeOut' } }}
              className="relative w-full max-w-md"
            >
              <SpotlightCard
                theme={theme} spotlightColor="var(--alert)" intensity={theme === 'dark' ? 0.24 : 0.6} spotlightSize={300} ambient className="p-6! sm:p-8!"
                style={{ '--spotlight-card-surface': 'var(--card)', '--spotlight-card-border': 'var(--line)', '--spotlight-card-shadow': '0 30px 70px -20px rgb(0 0 0 / 0.55)' }}
              >
                <div className="grid justify-items-center text-center">
                  <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', bounce: 0.55, duration: 0.6, delay: 0.08 }} className="relative grid size-18 place-items-center">
                    {[0, 1].map(i => (
                      <motion.span key={i} aria-hidden initial={{ scale: 1, opacity: 0 }} animate={{ scale: 1.7, opacity: [0, 0.45, 0] }} transition={{ duration: 1.3, ease: 'easeOut', delay: 0.35 + i * 0.4 }} className="absolute inset-0 rounded-full border-2 border-alert" />
                    ))}
                    <span className="absolute inset-0 rounded-full bg-alert-soft" />
                    <motion.span animate={{ rotate: [0, -16, 13, -9, 5, 0] }} transition={{ duration: 0.65, delay: 0.4 }} className="relative text-alert"><Icon size={34} weight="fill" aria-hidden /></motion.span>
                  </motion.span>
                  <h2 id={`${id}-title`} className="mt-5 w-full">
                    <BlurText text={`Are you sure you want to ${ask.what}?`} trigger="load" delay={35} distance={18} blur={8} className="justify-center text-[1.35rem] leading-snug font-bold tracking-tight wrap-anywhere" />
                  </h2>
                  <motion.p id={`${id}-text`} {...rise(0.2)} className="mt-2.5 text-soft wrap-anywhere">{ask.text}</motion.p>
                  {error && (
                    <motion.p role="alert" animate={{ x: [0, -9, 8, -6, 4, 0] }} transition={{ duration: 0.4 }} className="mt-5 w-full rounded-xl bg-alert-soft px-4 py-3 text-[15px] font-medium text-alert">{error}</motion.p>
                  )}
                  <motion.div {...rise(0.28)} className="mt-7 grid w-full gap-3 sm:grid-cols-2">
                    <Button look="line" disabled={busy} onClick={close}>{ask.keep ?? 'No, keep it'}</Button>
                    <Button look="alert" disabled={busy} onClick={run}>{busy ? 'Please wait' : ask.action}</Button>
                  </motion.div>
                </div>
              </SpotlightCard>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </dialog>
  )
}
