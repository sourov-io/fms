import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { api } from '../api'
import Building from '../components/Building'
import { ThemeToggle } from '../components/Shell'
import { Button, Ring } from '../components/ui'
import { phoneText } from '../lib'
import BlurText from '../reactbits/BlurText'
import { useApp } from '../state'

export default function Login() {
  const { setSession } = useApp()
  const [phone, setPhone] = useState('')
  const [sent, setSent] = useState(null)
  const [code, setCode] = useState('')
  const [wait, setWait] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const codeRef = useRef(null)

  const waiting = wait > 0
  useEffect(() => {
    if (!waiting) return
    const t = setInterval(() => setWait(w => Math.max(0, w - 1)), 1000)
    return () => clearInterval(t)
  }, [waiting])

  const askForCode = async () => {
    setBusy(true)
    setError('')
    try {
      const answer = await api('auth/request-code', 'POST', { phone })
      setSent(answer)
      setCode('')
      setWait(answer.wait)
      codeRef.current?.focus()
    } catch (e) {
      setError(e.message)
      if (e.wait && sent) setWait(e.wait)
    }
    setBusy(false)
  }
  const logIn = async value => {
    setBusy(true)
    setError('')
    try {
      const answer = await api('auth/verify', 'POST', { phone: sent.phone, code: value })
      setSession(s => ({ ...s, ...answer }))
    } catch (e) {
      setError(e.message)
      setCode('')
      setBusy(false)
      codeRef.current?.focus()
    }
  }

  const problem = error && <p role="alert" className="rounded-xl bg-[#4a2a1c] px-4 py-3 text-[15px] text-[#ffc3a5]">{error}</p>
  return (
    <main className="flex min-h-dvh flex-col bg-field text-field-ink lg:grid lg:grid-cols-[1.15fr_1fr]">
      <section className="relative flex min-h-72 flex-1 overflow-hidden px-6 pt-8 sm:px-10 lg:min-h-dvh lg:p-14 lg:pb-0">
        <div className="relative z-10 max-w-[56%] lg:max-w-[46%]">
          <h1>
            {['Every flat.', 'Every month.', 'One record.'].map((line, i) => (
              <BlurText key={line} text={line} delay={90 + i * 40} className="flex-nowrap! text-[clamp(1.6rem,6vw,2.6rem)] leading-[1.14] whitespace-nowrap lg:text-[clamp(2rem,3.4vw,3.6rem)] font-bold tracking-tight" />
            ))}
          </h1>
          <p className="mt-4 max-w-xs text-[15px] leading-relaxed lg:text-lg">Service charges and expenses for the whole building.</p>
        </div>
        <Building className="absolute right-6 bottom-0 h-[86%] w-[34%] max-w-44 sm:right-12 sm:max-w-52 lg:right-14 lg:h-[84%] lg:w-[36%] lg:max-w-80" />
      </section>

      <section className="on-coal relative z-10 flex flex-col justify-center rounded-t-[2rem] bg-night px-6 py-9 text-white sm:px-10 lg:rounded-none lg:rounded-l-[2.5rem] lg:px-16">
        <ThemeToggle className="absolute top-4 right-4 hover:bg-coal-lift" />
        <div className="mx-auto w-full max-w-md">
          <AnimatePresence mode="wait" initial={false}>
            {!sent ? (
              <motion.form key="phone" exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.18 }} className="grid gap-5" onSubmit={e => { e.preventDefault(); askForCode() }}>
                <div>
                  <h2 className="text-2xl font-bold tracking-tight">Log in</h2>
                  <p className="mt-1.5 text-[#c4beb5]">Enter your mobile number and we'll text you a code.</p>
                </div>
                <label className="block">
                  <span className="mb-1.5 block text-sm font-medium text-[#c4beb5]">Mobile number</span>
                  <input autoFocus required type="tel" autoComplete="tel" inputMode="tel" placeholder="01712 345678" value={phone} onChange={e => setPhone(e.target.value)} className="min-h-14 w-full rounded-2xl border border-[#5a5855] bg-transparent px-4 text-lg font-semibold placeholder:font-normal placeholder:text-[#96918a]" />
                </label>
                {problem}
                <Button type="submit" disabled={busy || !phone.trim()}>{busy ? 'Sending' : 'Send code'}</Button>
                <p className="text-sm leading-relaxed text-[#c4beb5]">Only numbers added by the building committee can log in.</p>
              </motion.form>
            ) : (
              <motion.form key="code" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.25 }} className="grid gap-5" onSubmit={e => { e.preventDefault(); logIn(code) }}>
                <div>
                  <h2 className="text-2xl font-bold tracking-tight">Enter your code</h2>
                  <p className="mt-1.5 text-[#c4beb5]">
                    If <b className="text-white">{phoneText(sent.phone)}</b> is registered, a 6-digit code is on its way.{' '}
                    <button type="button" className="font-medium text-sun underline underline-offset-4" onClick={() => { setSent(null); setError('') }}>Change number</button>
                  </p>
                </div>
                <label className="relative block">
                  <span className="sr-only">6-digit code</span>
                  <input
                    ref={codeRef} autoFocus autoComplete="one-time-code" inputMode="numeric" maxLength={6} value={code} disabled={busy}
                    onChange={e => {
                      const next = e.target.value.replace(/\D/g, '').slice(0, 6)
                      setCode(next)
                      if (next.length === 6 && !busy) logIn(next)
                    }}
                    className="peer absolute inset-0 z-10 w-full cursor-text opacity-0"
                  />
                  <span aria-hidden className="grid grid-cols-6 gap-2 sm:gap-3 [&>.now]:border-[#5a5855] peer-focus:[&>.now]:border-sun">
                    {Array.from({ length: 6 }, (_, i) => (
                      <span key={i} className={`grid h-15 place-items-center rounded-2xl border-2 text-2xl font-bold transition-colors ${code[i] ? 'border-sun bg-sun text-night' : i === code.length ? 'now' : 'border-[#45423f]'}`}>
                        {code[i] && <motion.span initial={{ scale: 0.4 }} animate={{ scale: 1 }} transition={{ type: 'spring', bounce: 0.5 }}>{code[i]}</motion.span>}
                      </span>
                    ))}
                  </span>
                </label>
                {sent.test_code && (
                  <p className="rounded-xl bg-[#343332] px-4 py-3 text-[15px]">
                    Test mode, no SMS sent. Your code is <button type="button" className="font-bold text-sun underline underline-offset-4" onClick={() => { setCode(sent.test_code); logIn(sent.test_code) }}>{sent.test_code}</button>
                  </p>
                )}
                {problem}
                <div className="flex min-h-12 items-center gap-3 text-[15px] text-[#c4beb5]">
                  {waiting ? (
                    <><Ring value={wait / 60} size={46}><span className="text-sm text-white">{wait}</span></Ring>seconds until you can ask for a new code</>
                  ) : (
                    <button type="button" disabled={busy} onClick={askForCode} className="min-h-11 font-semibold text-sun underline underline-offset-4">Send a new code</button>
                  )}
                </div>
                <Button type="submit" disabled={busy || code.length < 6}>{busy ? 'Checking' : 'Log in'}</Button>
              </motion.form>
            )}
          </AnimatePresence>
        </div>
      </section>
    </main>
  )
}
